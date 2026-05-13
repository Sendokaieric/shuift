import React, { useState, useCallback, useEffect } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Modal, Pressable,
  TextInput, KeyboardAvoidingView, Platform, Alert, Share,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import QRCode from "react-native-qrcode-svg";
import { useTheme } from "../../src/ThemeContext";
import { useAuth } from "../../src/AuthContext";
import { api } from "../../src/api";
import { useWS } from "../../src/ws";
import { FONTS } from "../../src/theme";
import GroupCard from "../../src/components/GroupCard";
import type { GroupSummary } from "../../src/components/GroupCard";
import JoinGroupModal from "../../src/components/JoinGroupModal";
import EmptyState from "../../src/components/EmptyState";
import TooltipBubble from "../../src/components/TooltipBubble";

type RankingMember = {
  id: string; name: string; username: string; level: number;
  total_ml: number; percent: number; daily_goal_ml: number;
  position: number; is_you: boolean; current_streak: number;
};

type DuelView = {
  id: string; status: string; my_role: string; my_ml: number; opp_ml: number;
  duration_hours: number; ends_at: string | null; winner_id: string | null;
  opponent: { id: string; name: string; username: string; level: number };
  challenger_id: string; opponent_id: string;
};

type Tab = "today" | "week" | "alltime" | "duels";

function avatarColor(seed: string) {
  const colors = ["#1D9E75", "#00C9B1", "#1A56DB", "#7C3AED", "#F59E0B", "#F43F5E"];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return colors[Math.abs(h) % colors.length];
}

function timeLeft(endsAt: string | null) {
  if (!endsAt) return "—";
  const ms = new Date(endsAt).getTime() - Date.now();
  if (ms <= 0) return "encerrado";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return `${h}h ${m}min`;
}

function RankRow({ m, c, onPoke }: { m: RankingMember; c: any; onPoke?: (id: string) => void }) {
  const router = useRouter();
  const medal = m.position === 1 ? "🥇" : m.position === 2 ? "🥈" : m.position === 3 ? "🥉" : `#${m.position}`;
  const pct = Math.min(100, m.percent || 0);
  const barColor = pct >= 100 ? c.brand.primary : pct > 30 ? c.brand.gold : c.brand.coral;
  return (
    <TouchableOpacity
      testID={m.is_you ? "rank-row-you" : `rank-row-${m.position}`}
      onPress={() => !m.is_you && router.push(`/friend/${m.id}`)}
      style={[
        styles.rankRow,
        { backgroundColor: c.card, borderColor: m.is_you ? c.brand.cyan : c.border },
        m.is_you && { borderWidth: 2 },
      ]}
    >
      <Text style={[styles.medal, { color: c.text }]}>{medal}</Text>
      <View style={[styles.avatar, { backgroundColor: avatarColor(m.id) }]}>
        <Text style={styles.avatarText}>{m.name.charAt(0).toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rankName, { color: c.text }]} numberOfLines={1}>
          {m.name} {m.is_you && <Text style={{ color: c.brand.cyan }}>(Você)</Text>}
        </Text>
        <View style={[styles.barBg, { backgroundColor: c.border }]}>
          <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: barColor }]} />
        </View>
        <Text style={[styles.rankSub, { color: c.textMuted }]}>
          {m.total_ml}ml · Lv {m.level}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text style={[styles.percent, { color: barColor }]}>{m.percent}%</Text>
        {!m.is_you && onPoke ? (
          <TouchableOpacity testID={`poke-${m.id}`} onPress={() => onPoke(m.id)} style={styles.pokeBtn}>
            <Text style={{ fontSize: 16 }}>👉</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

export default function Friends() {
  const { c } = useTheme();
  const { user } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"friends" | "groups">("friends");
  const [tab, setTab] = useState<Tab>("today");
  const [ranking, setRanking] = useState<RankingMember[]>([]);
  const [pending, setPending] = useState<any[]>([]);
  const [activeDuels, setActiveDuels] = useState<DuelView[]>([]);
  const [pendingDuels, setPendingDuels] = useState<DuelView[]>([]);
  const [duelHistory, setDuelHistory] = useState<DuelView[]>([]);
  const [duelStats, setDuelStats] = useState({ wins: 0, losses: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [duelOpen, setDuelOpen] = useState(false);
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [joinOpen, setJoinOpen] = useState(false);

  const period = tab === "today" ? "today" : tab === "week" ? "week" : "alltime";

  const load = useCallback(async () => {
    try {
      if (mode === "friends") {
        const [rk, pn] = await Promise.all([
          api<{ ranking: RankingMember[] }>(`/ranking?period=${period}`),
          api<{ pending: any[] }>(`/friends/pending`),
        ]);
        setRanking(rk.ranking);
        setPending(pn.pending);
        if (tab === "duels") {
          const [a, p, h] = await Promise.all([
            api<{ duels: DuelView[] }>("/duels/active"),
            api<{ duels: DuelView[] }>("/duels/pending"),
            api<{ duels: DuelView[]; wins: number; losses: number }>("/duels/history"),
          ]);
          setActiveDuels(a.duels);
          setPendingDuels(p.duels);
          setDuelHistory(h.duels);
          setDuelStats({ wins: h.wins, losses: h.losses });
        }
      } else {
        const r = await api<{ groups: GroupSummary[] }>("/groups/mine");
        setGroups(r.groups);
      }
    } catch {}
  }, [period, tab, mode]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => { load(); }, [load]);

  // WS live updates
  useWS((event) => {
    if (event === "ranking_update" || event === "duel_update") load();
  });

  // 30s polling fallback
  useEffect(() => {
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [load]);

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const handlePoke = async (uid: string) => {
    try {
      await api(`/pokes/${uid}`, { method: "POST", body: { type: "poke" } });
      Alert.alert("👉", "Cutucada enviada!");
    } catch (e: any) {
      Alert.alert("Ops", e.message || "Erro");
    }
  };

  const acceptFriend = async (fid: string) => {
    try { await api(`/friends/${fid}/accept`, { method: "POST" }); await load(); } catch {}
  };
  const declineFriend = async (fid: string) => {
    try { await api(`/friends/${fid}/decline`, { method: "POST" }); await load(); } catch {}
  };

  const acceptDuel = async (id: string) => {
    try { await api(`/duels/${id}/accept`, { method: "POST" }); await load(); } catch {}
  };
  const declineDuel = async (id: string) => {
    try { await api(`/duels/${id}/decline`, { method: "POST" }); await load(); } catch {}
  };

  const me = ranking.find((m) => m.is_you);
  const ahead = ranking.find((m) => !m.is_you && me && m.position < me.position);
  const isFirst = me && me.position === 1;
  const noWaterFriend = ranking.find((m) => !m.is_you && m.total_ml === 0);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="friends-screen">
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.brand.cyan} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: c.text }]}>{mode === "friends" ? "Amigos 👥" : "Grupos 💪"}</Text>
          {mode === "friends" ? (
            <TouchableOpacity
              testID="add-friend-btn"
              style={[styles.addBtn, { backgroundColor: c.brand.blue }]}
              onPress={() => setAddOpen(true)}
            >
              <Ionicons name="person-add" size={16} color="#fff" />
              <Text style={styles.addBtnText}>Adicionar</Text>
              <TooltipBubble
                storageKey="friends_add_btn_v1"
                title="Convide seus amigos!"
                message="Adicione amigos pelo @ ou via QR code para competir e duelar 💪"
                position="bottom"
                arrowOffset={20}
              />
            </TouchableOpacity>
          ) : (
            <View style={{ flexDirection: "row", gap: 6 }}>
              <TouchableOpacity
                testID="join-group-btn"
                style={[styles.addBtn, { backgroundColor: c.brand.blue }]}
                onPress={() => setJoinOpen(true)}
              >
                <Ionicons name="enter-outline" size={16} color="#fff" />
                <Text style={styles.addBtnText}>Código</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="create-group-btn"
                style={[styles.addBtn, { backgroundColor: c.brand.primary }]}
                onPress={() => router.push("/group/create" as any)}
              >
                <Ionicons name="add" size={18} color="#fff" />
                <Text style={styles.addBtnText}>Criar</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Mode toggle */}
        <View style={[styles.modeRow, { backgroundColor: c.card, borderColor: c.border }]}>
          {(["friends", "groups"] as const).map((m) => (
            <TouchableOpacity
              key={m}
              testID={`mode-${m}`}
              onPress={() => setMode(m)}
              style={[styles.modeBtn, mode === m && { backgroundColor: c.brand.primary }]}
            >
              <Text style={[styles.modeText, { color: mode === m ? "#fff" : c.textMuted }]}>
                {m === "friends" ? "Amigos" : "Grupos"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {mode === "groups" ? (
          <>
            {groups.length === 0 ? (
              <EmptyState
                emoji="💪"
                title="Sem grupos ainda"
                message="Crie um desafio em grupo ou entre com um código de convite. Vocês contribuem juntos para uma meta coletiva!"
                ctaLabel="+ Criar desafio"
                onCta={() => router.push("/group/create" as any)}
                testID="empty-groups"
              />
            ) : (
              groups.map((g) => <GroupCard key={g.id} g={g} onPress={() => router.push(`/group/${g.id}` as any)} />)
            )}
          </>
        ) : null}

        {mode === "friends" ? (
          <>
        {/* Pending Requests */}
        {pending.length > 0 ? (
          <View style={styles.section} testID="friend-requests">
            <Text style={[styles.sectionTitle, { color: c.text }]}>Pedidos pendentes ({pending.length})</Text>
            {pending.map((p) => (
              <View key={p.friendship_id} style={[styles.pendingCard, { backgroundColor: c.card, borderColor: c.border }]}>
                <View style={[styles.avatar, { backgroundColor: avatarColor(p.user.id) }]}>
                  <Text style={styles.avatarText}>{p.user.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rankName, { color: c.text }]}>{p.user.name}</Text>
                  <Text style={[styles.rankSub, { color: c.textMuted }]}>@{p.user.username} · Lv {p.user.level}</Text>
                </View>
                <TouchableOpacity testID={`accept-${p.friendship_id}`} onPress={() => acceptFriend(p.friendship_id)} style={[styles.smallBtn, { backgroundColor: c.brand.primary }]}>
                  <Ionicons name="checkmark" size={18} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity testID={`decline-${p.friendship_id}`} onPress={() => declineFriend(p.friendship_id)} style={[styles.smallBtn, { backgroundColor: c.brand.coral }]}>
                  <Ionicons name="close" size={18} color="#fff" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : null}

        {/* Tabs */}
        <View style={[styles.tabs, { backgroundColor: c.card, borderColor: c.border }]}>
          {(["today", "week", "alltime", "duels"] as Tab[]).map((t) => (
            <TouchableOpacity
              key={t}
              testID={`tab-${t}`}
              onPress={() => setTab(t)}
              style={[styles.tab, tab === t && { backgroundColor: c.brand.primary }]}
            >
              <Text style={[styles.tabText, { color: tab === t ? "#fff" : c.textMuted }]}>
                {t === "today" ? "Hoje" : t === "week" ? "Semana" : t === "alltime" ? "Total" : "Duelos ⚔️"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab !== "duels" ? (
          <>
            {/* Ranking */}
            {ranking.map((m) => (
              <RankRow key={m.id} m={m} c={c} onPoke={tab === "today" ? handlePoke : undefined} />
            ))}

            {/* Contextual cards */}
            {tab === "today" && ahead ? (
              <View style={[styles.ctxCard, { backgroundColor: c.card, borderColor: c.brand.coral }]}>
                <Text style={[styles.ctxTitle, { color: c.text }]}>
                  🔥 {ahead.name} está {ahead.percent - (me?.percent || 0)}% na sua frente!
                </Text>
                <TouchableOpacity onPress={() => handlePoke(ahead.id)} style={[styles.ctxBtn, { backgroundColor: c.brand.coral }]}>
                  <Text style={styles.ctxBtnText}>Reagir 💪</Text>
                </TouchableOpacity>
              </View>
            ) : null}
            {tab === "today" && isFirst && ranking.length > 1 ? (
              <View style={[styles.ctxCard, { backgroundColor: c.card, borderColor: c.brand.gold }]}>
                <Text style={[styles.ctxTitle, { color: c.text }]}>😎 Você está dominando! Continue assim</Text>
              </View>
            ) : null}
            {tab === "today" && noWaterFriend ? (
              <View style={[styles.ctxCard, { backgroundColor: c.card, borderColor: c.brand.purple }]}>
                <Text style={[styles.ctxTitle, { color: c.text }]}>💀 {noWaterFriend.name} ainda não bebeu nada hoje</Text>
                <TouchableOpacity onPress={() => handlePoke(noWaterFriend.id)} style={[styles.ctxBtn, { backgroundColor: c.brand.purple }]}>
                  <Text style={styles.ctxBtnText}>Cutucar 👉</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {ranking.length === 1 ? (
              <EmptyState
                emoji="💧"
                title="Você está sozinho aqui"
                message="Convide seus amigos e mostre quem é o mais hidratado 💪"
                ctaLabel="+ Adicionar amigo"
                onCta={() => setAddOpen(true)}
                testID="empty-friends"
              />
            ) : null}
          </>
        ) : (
          <DuelsTab
            c={c}
            active={activeDuels}
            pending={pendingDuels}
            history={duelHistory}
            stats={duelStats}
            onAccept={acceptDuel}
            onDecline={declineDuel}
            onCreate={() => setDuelOpen(true)}
          />
        )}
        </>
        ) : null}
      </ScrollView>

      <AddFriendModal open={addOpen} onClose={() => setAddOpen(false)} c={c} myUsername={user?.username || ""} onAdded={load} />
      <CreateDuelModal open={duelOpen} onClose={() => setDuelOpen(false)} c={c} onCreated={load} />
      <JoinGroupModal open={joinOpen} onClose={() => setJoinOpen(false)} onJoined={load} />
    </SafeAreaView>
  );
}

function DuelsTab({ c, active, pending, history, stats, onAccept, onDecline, onCreate }: any) {
  return (
    <View>
      <TouchableOpacity testID="create-duel-btn" onPress={onCreate} style={[styles.bigBtn, { backgroundColor: c.brand.coral }]}>
        <Text style={styles.bigBtnText}>+ Criar duelo ⚔️</Text>
      </TouchableOpacity>

      {active.length === 0 && pending.length === 0 ? (
        <EmptyState
          emoji="🥊"
          title="Nenhum duelo ativo"
          message="Desafie um amigo para um duelo 1×1 e mostre quem é o mais hidratado!"
          testID="empty-duels"
        />
      ) : null}

      {active.length > 0 ? (
        <>
          <Text style={[styles.sectionTitle, { color: c.text, marginTop: 20 }]}>Em andamento</Text>
          {active.map((d: DuelView) => (
            <LinearGradient key={d.id} colors={["#1D9E75", "#00C9B1"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.duelActive}>
              <Text style={styles.duelHead}>⚔️ vs {d.opponent.name}</Text>
              <View style={styles.duelScore}>
                <View style={{ flex: 1, alignItems: "flex-start" }}>
                  <Text style={styles.duelLabel}>VOCÊ</Text>
                  <Text style={styles.duelMl}>{d.my_ml}ml</Text>
                </View>
                <Text style={styles.duelVs}>×</Text>
                <View style={{ flex: 1, alignItems: "flex-end" }}>
                  <Text style={styles.duelLabel}>{d.opponent.name.toUpperCase()}</Text>
                  <Text style={styles.duelMl}>{d.opp_ml}ml</Text>
                </View>
              </View>
              <Text style={styles.duelTime}>⏰ Faltam {timeLeft(d.ends_at)}</Text>
            </LinearGradient>
          ))}
        </>
      ) : null}

      {pending.length > 0 ? (
        <>
          <Text style={[styles.sectionTitle, { color: c.text, marginTop: 20 }]}>Convites pendentes</Text>
          {pending.map((d: DuelView) => (
            <View key={d.id} style={[styles.duelPending, { backgroundColor: c.card, borderColor: c.border }]}>
              <Text style={[styles.rankName, { color: c.text }]}>
                {d.my_role === "opponent" ? `${d.opponent.name} te desafiou` : `Aguardando ${d.opponent.name}`}
              </Text>
              <Text style={[styles.rankSub, { color: c.textMuted }]}>{d.duration_hours}h</Text>
              {d.my_role === "opponent" ? (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TouchableOpacity testID={`duel-accept-${d.id}`} onPress={() => onAccept(d.id)} style={[styles.smallBtn, { backgroundColor: c.brand.primary }]}>
                    <Ionicons name="checkmark" size={18} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity testID={`duel-decline-${d.id}`} onPress={() => onDecline(d.id)} style={[styles.smallBtn, { backgroundColor: c.brand.coral }]}>
                    <Ionicons name="close" size={18} color="#fff" />
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          ))}
        </>
      ) : null}

      <View style={[styles.statsRow, { marginTop: 20 }]}>
        <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={styles.statEmoji}>🏆</Text>
          <Text style={[styles.statValue, { color: c.text }]}>{stats.wins}</Text>
          <Text style={[styles.statLabel, { color: c.textMuted }]}>vitórias</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={styles.statEmoji}>💀</Text>
          <Text style={[styles.statValue, { color: c.text }]}>{stats.losses}</Text>
          <Text style={[styles.statLabel, { color: c.textMuted }]}>derrotas</Text>
        </View>
      </View>

      {history.length > 0 ? (
        <>
          <Text style={[styles.sectionTitle, { color: c.text, marginTop: 20 }]}>Histórico</Text>
          {history.map((d: DuelView) => {
            const won = d.winner_id && ((d.my_role === "challenger" && d.winner_id === d.challenger_id) || (d.my_role === "opponent" && d.winner_id === d.opponent_id));
            return (
              <View key={d.id} style={[styles.histRow, { backgroundColor: c.card, borderColor: c.border }]}>
                <Text style={[styles.histResult, { color: won ? c.brand.primary : c.brand.coral }]}>
                  {won ? "VITÓRIA" : d.winner_id ? "DERROTA" : "EMPATE"}
                </Text>
                <Text style={[styles.rankName, { color: c.text, flex: 1 }]}>vs {d.opponent.name}</Text>
                <Text style={[styles.rankSub, { color: c.textMuted }]}>{d.my_ml} × {d.opp_ml}</Text>
              </View>
            );
          })}
        </>
      ) : null}
    </View>
  );
}

function AddFriendModal({ open, onClose, c, myUsername, onAdded }: any) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<"search" | "share">("search");

  useEffect(() => {
    if (q.length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      try {
        const r = await api<{ results: any[] }>(`/friends/search?q=${encodeURIComponent(q)}`);
        setResults(r.results);
      } catch {}
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const send = async (username: string) => {
    setAdding(true);
    try {
      await api("/friends/request", { method: "POST", body: { username } });
      Alert.alert("✓", "Pedido enviado!");
      setQ("");
      onAdded();
      onClose();
    } catch (e: any) {
      Alert.alert("Ops", e.message || "Erro");
    } finally { setAdding(false); }
  };

  const shareCode = async () => {
    try {
      await Share.share({ message: `Adiciona @${myUsername} no HydroQuest! 💧` });
    } catch {}
  };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: c.card }]} onPress={(e) => e.stopPropagation()}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: c.text }]}>Adicionar amigo</Text>
            <View style={[styles.tabs, { backgroundColor: c.bg, borderColor: c.border, marginBottom: 16 }]}>
              {(["search", "share"] as const).map((v) => (
                <TouchableOpacity
                  key={v}
                  testID={`addfriend-${v}`}
                  onPress={() => setView(v)}
                  style={[styles.tab, view === v && { backgroundColor: c.brand.primary }]}
                >
                  <Text style={[styles.tabText, { color: view === v ? "#fff" : c.textMuted }]}>
                    {v === "search" ? "Buscar" : "Meu código"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {view === "search" ? (
              <>
                <TextInput
                  testID="search-input"
                  placeholder="@username#0000"
                  placeholderTextColor={c.textMuted}
                  value={q}
                  onChangeText={setQ}
                  autoCapitalize="none"
                  style={[styles.input, { backgroundColor: c.bg, color: c.text, borderColor: c.border }]}
                />
                {results.map((r) => (
                  <View key={r.id} style={[styles.searchRow, { borderColor: c.border }]}>
                    <View style={[styles.avatar, { backgroundColor: avatarColor(r.id) }]}>
                      <Text style={styles.avatarText}>{r.name.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.rankName, { color: c.text }]}>{r.name}</Text>
                      <Text style={[styles.rankSub, { color: c.textMuted }]}>@{r.username} · Lv {r.level}</Text>
                    </View>
                    <TouchableOpacity testID={`add-${r.id}`} onPress={() => send(r.username)} disabled={adding} style={[styles.smallBtn2, { backgroundColor: c.brand.primary }]}>
                      <Text style={styles.smallBtn2Text}>+ Add</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </>
            ) : (
              <View style={{ alignItems: "center", paddingVertical: 12 }}>
                <View style={{ backgroundColor: "#fff", padding: 16, borderRadius: 16 }}>
                  <QRCode value={`hydroquest:${myUsername}`} size={180} />
                </View>
                <Text style={[styles.codeText, { color: c.text, marginTop: 16 }]}>@{myUsername}</Text>
                <TouchableOpacity testID="share-code" onPress={shareCode} style={[styles.bigBtn, { backgroundColor: c.brand.primary, marginTop: 16, alignSelf: "stretch" }]}>
                  <Text style={styles.bigBtnText}>Compartilhar</Text>
                </TouchableOpacity>
              </View>
            )}
          </KeyboardAvoidingView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function CreateDuelModal({ open, onClose, c, onCreated }: any) {
  const [friends, setFriends] = useState<any[]>([]);
  const [duration, setDuration] = useState(24);

  useEffect(() => {
    if (!open) return;
    api<{ friends: any[] }>("/friends").then((r) => setFriends(r.friends)).catch(() => {});
  }, [open]);

  const create = async (opponent_id: string) => {
    try {
      await api("/duels", { method: "POST", body: { opponent_id, duration_hours: duration } });
      Alert.alert("⚔️", "Desafio enviado!");
      onCreated();
      onClose();
    } catch (e: any) {
      Alert.alert("Ops", e.message || "Erro");
    }
  };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: c.card }]} onPress={(e) => e.stopPropagation()}>
          <View style={styles.sheetHandle} />
          <Text style={[styles.sheetTitle, { color: c.text }]}>Criar duelo ⚔️</Text>
          <Text style={[styles.label, { color: c.textMuted }]}>DURAÇÃO</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[24, 48].map((h) => (
              <TouchableOpacity
                key={h}
                onPress={() => setDuration(h)}
                style={[
                  styles.durChip,
                  { borderColor: c.border, backgroundColor: c.bg },
                  duration === h && { backgroundColor: c.brand.primary, borderColor: c.brand.primary },
                ]}
              >
                <Text style={{ color: duration === h ? "#fff" : c.text, fontFamily: FONTS.bold }}>{h}h</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={[styles.label, { color: c.textMuted, marginTop: 16 }]}>ESCOLHA O OPONENTE</Text>
          {friends.length === 0 ? (
            <Text style={[styles.emptyText, { color: c.textMuted, padding: 24, textAlign: "center" }]}>
              Adicione amigos primeiro
            </Text>
          ) : friends.map((f) => (
            <TouchableOpacity key={f.id} testID={`pick-${f.id}`} onPress={() => create(f.id)} style={[styles.searchRow, { borderColor: c.border }]}>
              <View style={[styles.avatar, { backgroundColor: avatarColor(f.id) }]}>
                <Text style={styles.avatarText}>{f.name.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rankName, { color: c.text }]}>{f.name}</Text>
                <Text style={[styles.rankSub, { color: c.textMuted }]}>@{f.username} · Lv {f.level}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
            </TouchableOpacity>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 24, paddingBottom: 64 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 16 },
  title: { flex: 1, fontSize: 28, fontFamily: FONTS.black, letterSpacing: -0.3 },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  addBtnText: { color: "#fff", fontFamily: FONTS.bold, fontSize: 13 },
  modeRow: { flexDirection: "row", borderRadius: 14, borderWidth: 1, padding: 4, marginBottom: 16 },
  modeBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: "center" },
  modeText: { fontFamily: FONTS.bold, fontSize: 13 },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 15, fontFamily: FONTS.bold, marginBottom: 8 },
  pendingCard: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 14, borderWidth: 1, gap: 10, marginBottom: 8 },
  tabs: { flexDirection: "row", borderRadius: 14, borderWidth: 1, padding: 4, marginBottom: 16 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  tabText: { fontFamily: FONTS.bold, fontSize: 12 },
  rankRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, marginBottom: 8 },
  medal: { width: 32, fontSize: 18, fontFamily: FONTS.black, textAlign: "center" },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontFamily: FONTS.black, fontSize: 16 },
  rankName: { fontSize: 14, fontFamily: FONTS.bold },
  rankSub: { fontSize: 11, fontFamily: FONTS.semibold, marginTop: 2 },
  barBg: { height: 6, borderRadius: 3, marginTop: 6, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 3 },
  percent: { fontSize: 16, fontFamily: FONTS.black },
  pokeBtn: { padding: 4, marginTop: 4 },
  ctxCard: { padding: 14, borderRadius: 14, borderWidth: 2, marginTop: 12, gap: 8 },
  ctxTitle: { fontSize: 14, fontFamily: FONTS.bold },
  ctxBtn: { alignSelf: "flex-start", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  ctxBtnText: { color: "#fff", fontFamily: FONTS.bold, fontSize: 13 },
  empty: { alignItems: "center", padding: 32 },
  emptyTitle: { fontFamily: FONTS.black, fontSize: 18, marginTop: 8 },
  emptyText: { textAlign: "center", marginTop: 6, fontSize: 13, fontFamily: FONTS.regular, lineHeight: 20 },
  smallBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", marginLeft: 4 },
  smallBtn2: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  smallBtn2Text: { color: "#fff", fontFamily: FONTS.bold, fontSize: 13 },
  bigBtn: { padding: 16, borderRadius: 14, alignItems: "center" },
  bigBtnText: { color: "#fff", fontFamily: FONTS.black, fontSize: 16 },
  duelActive: { borderRadius: 16, padding: 16, marginBottom: 8 },
  duelHead: { color: "#fff", fontFamily: FONTS.black, fontSize: 16 },
  duelScore: { flexDirection: "row", alignItems: "center", marginTop: 12 },
  duelLabel: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 1 },
  duelMl: { color: "#fff", fontFamily: FONTS.black, fontSize: 28, marginTop: 4 },
  duelVs: { color: "#fff", fontFamily: FONTS.black, fontSize: 22, marginHorizontal: 8 },
  duelTime: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.semibold, fontSize: 12, marginTop: 12 },
  duelPending: { padding: 14, borderRadius: 14, borderWidth: 1, gap: 6, marginBottom: 8 },
  histRow: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 6, gap: 10 },
  histResult: { fontFamily: FONTS.black, fontSize: 11, letterSpacing: 1, width: 70 },
  statsRow: { flexDirection: "row", gap: 10 },
  statCard: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 14, alignItems: "center" },
  statEmoji: { fontSize: 22 },
  statValue: { fontSize: 22, fontFamily: FONTS.black, marginTop: 2 },
  statLabel: { fontSize: 11, fontFamily: FONTS.semibold, marginTop: 2 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: { padding: 24, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 40, maxHeight: "85%" },
  sheetHandle: { width: 40, height: 4, backgroundColor: "#94A3B8", borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  sheetTitle: { fontSize: 22, fontFamily: FONTS.black, marginBottom: 16 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, fontFamily: FONTS.regular, marginBottom: 12 },
  searchRow: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 6, gap: 10 },
  codeText: { fontSize: 22, fontFamily: FONTS.black },
  durChip: { flex: 1, padding: 12, borderRadius: 12, borderWidth: 1, alignItems: "center" },
  label: { fontSize: 11, fontFamily: FONTS.bold, letterSpacing: 1.2, marginBottom: 8 },
});
