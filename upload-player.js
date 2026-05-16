/**
 * MiniMax Music Player - 一键上传脚本
 * 
 * 使用前：先修改下面的 OSS 配置和 CDN 基础路径
 * 
 * 用法：node upload-player.js
 */

const OSS = require('ali-oss');
const fs = require('fs');
const path = require('path');

// ==================== 配置区（替换为你自己的）====================
const client = new OSS({
  region: 'oss-cn-hangzhou',           // 你的 OSS 区域，例如 oss-cn-beijing
  accessKeyId: 'YOUR_ACCESS_KEY_ID',  // 替换为你的 AccessKey ID
  accessKeySecret: 'YOUR_ACCESS_KEY_SECRET', // 替换为你的 AccessKey Secret
  bucket: 'your-bucket-name'           // 替换为你的 Bucket 名称
});

const CDN_BASE = 'https://your-cdn.com'; // 替换为你的 CDN 域名（OSS 外链地址或已配置的自定义域名）
const MUSIC_DIR = 'music';               // OSS 上的目录，可按需修改
// ============================================================

const SCRIPT_DIR = path.dirname(__filename);

/**
 * 上传单个文件到 OSS
 * @param {string} localPath - 本地文件路径
 * @param {string} ossKey - OSS 上的路径（不含 CDN_BASE）
 * @param {string} contentType - Content-Type
 */
async function uploadFile(localPath, ossKey, contentType) {
  if (!fs.existsSync(localPath)) {
    console.warn(`⚠️  文件不存在，跳过: ${localPath}`);
    return null;
  }
  const buffer = fs.readFileSync(localPath);
  await client.put(ossKey, buffer, {
    headers: { 'Content-Type': contentType }
  });
  const url = `${CDN_BASE}/${ossKey}`;
  console.log(`  ✅ ${path.basename(localPath)} → ${url}`);
  return url;
}

async function main() {
  // 读取 player-data.json 获取歌曲列表
  const dataPath = path.join(SCRIPT_DIR, 'player-data.json');
  if (!fs.existsSync(dataPath)) {
    console.error('❌ player-data.json 不存在，请先创建');
    process.exit(1);
  }

  const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
  const playlist = data.playlist || [];

  console.log(`\n📋 检测到 ${playlist.length} 首歌曲\n`);

  // 上传所有歌曲的音频和封面
  for (const song of playlist) {
    const audioFile = path.join(SCRIPT_DIR, song.audio ? path.basename(song.audio) : '');
    const coverFile = path.join(SCRIPT_DIR, song.cover ? path.basename(song.cover) : '');

    console.log(`▶ 上传: ${song.title}`);
    if (audioFile) await uploadFile(audioFile, `${MUSIC_DIR}/${path.basename(song.audio)}`, 'audio/mpeg');
    if (coverFile) await uploadFile(coverFile, `${MUSIC_DIR}/${path.basename(song.cover)}`, 'image/png');
  }

  // 上传 player-data.json
  console.log('\n📄 上传 player-data.json...');
  await uploadFile(dataPath, `${MUSIC_DIR}/player-data.json`, 'application/json');

  // 上传 player.html
  const htmlPath = path.join(SCRIPT_DIR, 'player.html');
  console.log('\n📄 上传 player.html...');
  await uploadFile(htmlPath, `${MUSIC_DIR}/player.html`, 'text/html; charset=utf-8');

  console.log(`\n✅ 全部完成！播放器地址：${CDN_BASE}/${MUSIC_DIR}/player.html\n`);
}

main().catch(err => {
  console.error('❌ 上传失败:', err.message);
  process.exit(1);
});