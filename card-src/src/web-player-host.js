// Web 播放器的全局宿主。
//
// 卡片被卸载（切换 lovelace 页面、切换仪表盘、抽屉关闭）时 Lit 会调
// disconnectedCallback，原来这里直接 destroy 掉 Sendspin 会话，音乐跟着断。
// 现在把会话挂到 window 上的单例里：卡片卸载只解除回调绑定，音频继续播，
// 回到音乐页时新挂载的卡片把回调接回来，UI 立刻恢复到播放中的状态。
//
// 只有两种情况真正断开：用户点「断开」，或者页面本身被刷新/关闭。

const HOST_KEY = "__haMusicWebHost";

export function webPlayerHost() {
  if (typeof window === "undefined") {
    return { player: null, name: "", version: "", owner: null, since: 0 };
  }
  let host = window[HOST_KEY];
  if (!host || typeof host !== "object") {
    host = { player: null, name: "", version: "", owner: null, since: 0 };
    window[HOST_KEY] = host;
  }
  return host;
}

// 取一个可复用的会话：连接还活着才算数。后台被浏览器掐断的会话不接管，
// 让卡片走原来的重建流程。
export function takeWebPlayer() {
  const host = webPlayerHost();
  const player = host.player;
  if (!player) return null;
  let alive = false;
  try {
    alive = Boolean(player.isConnected);
  } catch {
    alive = false;
  }
  if (!alive) {
    host.player = null;
    host.name = "";
    host.version = "";
    return null;
  }
  return player;
}

export function holdWebPlayer(player, { name, version, owner } = {}) {
  const host = webPlayerHost();
  if (host.player && host.player !== player) {
    // 同一时刻只保留一个会话，避免两个 Web 播放器抢音频输出。
    try {
      host.player.disconnect();
    } catch {
      /* ignore */
    }
  }
  host.player = player || null;
  host.name = name || host.name || "";
  host.version = version || host.version || "";
  host.owner = owner || null;
  host.since = Date.now();
  return host;
}

export function releaseWebPlayer(owner) {
  const host = webPlayerHost();
  if (owner && host.owner && host.owner !== owner) return;
  // 会话本身留着，只摘 callback；音频继续。
  try {
    host.player?.unbind?.();
  } catch {
    /* ignore */
  }
  host.owner = null;
}

export function dropWebPlayer() {
  const host = webPlayerHost();
  const player = host.player;
  host.player = null;
  host.name = "";
  host.version = "";
  host.owner = null;
  if (!player) return;
  try {
    player.disconnect();
  } catch {
    /* ignore */
  }
}
