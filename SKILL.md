# MiniMax Music Player SKILL

> 一套基于 OSS CDN 的 AI 音乐播放器解决方案，支持多歌曲管理、歌词展示、收藏、分享。零服务器，纯静态部署，任何 Agent 均可使用。

---

## 一、架构原理

```
浏览器用户
    │
    ▼
 https://your-cdn.com/music/player.html     ← CDN 静态页面
    │
    │  JS 自动 fetch
    ▼
 https://your-cdn.com/music/player-data.json  ← 歌曲数据（JSON）
    │
    │  JS 解析 playlist
    ▼
┌─────────────────────────────────────────────────────────────┐
│                      player.html                             │
│                                                              │
│  • 渲染封面、标题、歌手、播放列表（支持搜索）                  │
│  • 读取 lyricsMode 决定歌词行为（自动/手动滚动）               │
│  • 音频直链指向 OSS CDN 文件                                 │
│  • URL 参数 ?index=N 决定播放哪首歌                          │
│  • localStorage 持久化：收藏、播放模式、歌词偏移              │
└─────────────────────────────────────────────────────────────┘
            │                         ▲
      audio 直链              lyricsMode 标识
            ▼                         │
 https://your-cdn.com/music/song.mp3  │
                                       │
OSS Bucket (CDN 加速) ◄───────────────┘
├── music/player.html
├── music/player-data.json
└── music/{song}.mp3 / {song}_cover.png
```

**核心要点**：
- `player.html` 纯静态，部署在 OSS CDN，无服务端逻辑
- 所有数据（歌曲列表、歌词）存在 `player-data.json`
- 音频和封面也是 OSS 文件，播放器通过 CDN URL 直接加载
- 分享通过 URL 参数 `?index=N` 实现

---

## 二、播放器功能

| 功能 | 说明 |
|------|------|
| 播放控制 | 播放/暂停/上一首/下一首 |
| 播放模式 | 顺序 / 随机 / 单曲循环 |
| 进度条 | 可点击跳转，显示当前时间/总时长 |
| 收藏 | 心形按钮，localStorage 持久化 |
| 搜索 | 播放列表实时过滤歌名/歌手 |
| 分享 | 复制链接，他人打开直接播放对应歌曲 |
| 歌词展示 | 双模式（自动滚动 / 手动翻页） |
| 歌词同步偏移 | 每首歌独立 ±9.9s 精细调节 |
| 移动端 | 右下角列表按钮弹出半屏列表 |

---

## 三、player-data.json 字段说明

```json
{
  "playlist": [
    {
      "id": "unique-song-id",              // ✅ 必填，全局唯一（收藏/偏移关联用）
      "title": "歌曲名",                   // ✅ 必填
      "artist": "歌手名",                  // ✅ 必填
      "cover": "https://your-cdn.com/music/song_cover.png", // ✅ OSS URL
      "audio": "https://your-cdn.com/music/song.mp3",        // ✅ OSS URL
      "lyrics": "...",                     // ❌ 可选，歌词文本
      "lyricsMode": "manual",             // ❌ 默认 manual（不自动滚动）
      "updatedAt": "2026-05-14"           // ✅ 必填，格式 YYYY-MM-DD
    }
  ]
}
```

### lyricsMode 双模式

| 模式 | 值 | 行为 | 适用场景 |
|------|------|------|----------|
| **自动滚动** | `auto` | 播放时检测 `[MM:SS]` 时间戳，自动滚动高亮 | 精确歌词 |
| **手动翻页** | `manual` | 歌词全部展示，用户自由滑动 | AI 生成歌词（时间戳不准） |

### 歌词格式

**自动模式**（含时间戳，`lyricsMode: "auto"`）：
```
[Verse]
[00:05]在黑暗中醒来
[00:10]光芒穿透了云层

[Chorus]
[00:15]因为我们都相信
[00:20]光芒永远不会熄灭
```

**手动模式**（无时间戳，`lyricsMode: "manual"`）：
```
[Verse]
在黑暗中醒来
光芒穿透了云层
守护着这片土地
```

标签行 `[Verse]` `[Chorus]` 等会被渲染为分割线。

---

## 四、快速开始

### 准备工作

你需要：
- 一个阿里云 OSS Bucket（公开读权限）
- OSS 已配置 CDN 加速（或自定义域名）
- Node.js 环境（运行上传脚本）

### Step 1 — 准备文件

下载本 SKILL 后，目录结构如下：

```
~/data/skills/music-player/
├── SKILL.md             ← 本文档
├── player.html          ← 播放器页面
├── upload-player.js     ← 一键上传脚本
└── sample-data.json     ← 示例数据（参考格式）
```

### Step 2 — 修改上传脚本配置

编辑 `upload-player.js` 顶部的 OSS 配置：

```javascript
const client = new OSS({
  region: 'oss-cn-hangzhou',       // 你的 OSS 区域
  accessKeyId: 'YOUR_ACCESS_KEY', // 替换为你的 AccessKey ID
  accessKeySecret: 'YOUR_ACCESS_KEY_SECRET', // 替换为你的 AccessKey Secret
  bucket: 'your-bucket-name'       // 替换为你的 Bucket 名称
});
```

以及 CDN 基础路径：

```javascript
const CDN_BASE = 'https://your-cdn.com'; // 替换为你的 CDN 域名
const MUSIC_DIR = 'music';                // OSS 上的目录（可选）
```

### Step 3 — 生成音乐和封面

使用 MiniMax CLI 生成音频和封面：

```bash
# 生成音乐（需准备歌词）
node mmx music generate \
  --prompt "音乐风格描述" \
  --lyrics "歌词内容" \
  --out "~/data/skills/music-player/新歌.mp3"

# 生成封面
node mmx image generate \
  --prompt "封面描述" \
  --out "~/data/skills/music-player/新歌封面.png"
```

### Step 4 — 添加歌曲到 player-data.json

在 `player-data.json` 的 `playlist` 数组**最前面**插入：

```json
{
  "playlist": [
    {
      "id": "unique-id-20260515",
      "title": "新歌名",
      "artist": "Artist",
      "cover": "https://your-cdn.com/music/新歌封面.png",
      "audio": "https://your-cdn.com/music/新歌.mp3",
      "lyrics": "[Verse]\n歌词内容...",
      "lyricsMode": "manual",
      "updatedAt": "2026-05-15"
    }
  ]
}
```

> 新歌放在数组最上面（index=0），播放器默认播放最新的一首。

### Step 5 — 上传到 OSS

```bash
node ~/data/skills/music-player/upload-player.js
```

脚本会自动：
1. 读取 `player-data.json` 的 playlist
2. 从本地目录找对应的音频和封面文件
3. 上传到 OSS 相同路径
4. 上传 `player-data.json` 和 `player.html`

> ⚠️ 本地文件名必须和 `player-data.json` 里 OSS URL 的最后一段一致。

### Step 6 — 验证

打开 `https://your-cdn.com/music/player.html` 检查：
- 封面是否显示
- 播放是否正常
- 歌词是否为手动模式

---

## 五、文件命名约定

| 文件类型 | 本地文件名 | OSS 路径 |
|----------|-----------|----------|
| 音频 | `song.mp3` | `music/song.mp3` |
| 封面 | `song_cover.png` | `music/song_cover.png` |
| 数据 | `player-data.json` | `music/player-data.json` |
| 页面 | `player.html` | `music/player.html` |

---

## 六、分享机制

播放器 URL 格式：`https://your-cdn.com/music/player.html?index=0`

- `index=0` 表示 playlist 数组中第一首歌
- 每次切歌 JS 自动更新 URL 的 `index` 参数
- 用户点击分享按钮 → 复制含当前 index 的链接 → 他人打开直接播放该歌曲

---

## 七、歌词同步偏移（高级）

每首歌独立的偏移量，存在 `localStorage['lyricsSyncOffsets']`：
- 格式：`{ "songId": offset_seconds }`
- 范围：±9.9s，精确 0.1s
- 点击播放器的 ⏱ 按钮展开面板调节：`−1s` `−0.1s` `+0.1s` `+1s`
- 适合 AI 生成歌词整体提前或滞后的情况

---

## 八、已知限制

| 情况 | 当前方案 |
|------|----------|
| AI 歌词和音频节奏偏差 | `lyricsMode: "manual"` 手动翻页 |
| 歌词无时间戳 | 全部展示不滚动 |
| 大文件上传 | 直接流式上传 |

---

## 九、依赖

- `ali-oss` — 阿里云 OSS SDK

```bash
npm install ali-oss
```

---

_本 SKILL 仅供学习参考，请勿上传包含个人信息的配置。_