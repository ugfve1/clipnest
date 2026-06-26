const searchInput = document.querySelector('#searchInput');
const clipList = document.querySelector('#clipList');
const countLabel = document.querySelector('#countLabel');

let clips = [];
let selectedIndex = 0;

function relativeTime(value) {
  const then = new Date(value).getTime();
  const diff = Math.max(0, Date.now() - then);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  return `${Math.floor(hours / 24)} 天前`;
}

function clipPreview(text) {
  return text.replace(/\s+/g, ' ').trim();
}

async function refresh() {
  clips = await window.clipnest.search(searchInput.value);
  selectedIndex = Math.min(selectedIndex, Math.max(0, clips.length - 1));
  render();
}

function render() {
  countLabel.textContent = String(clips.length);

  if (clips.length === 0) {
    clipList.innerHTML = '<div class="empty">还没有记录。复制一段文字后，这里会自动出现。</div>';
    return;
  }

  clipList.innerHTML = clips.map((clip, index) => `
    <article class="clip-item ${index === selectedIndex ? 'selected' : ''}" data-id="${clip.id}" data-index="${index}">
      <button class="star ${clip.favorite ? 'favorite' : ''}" data-action="favorite" title="${clip.favorite ? '取消收藏' : '收藏'}">${clip.favorite ? '★' : '☆'}</button>
      <div class="content">
        <div class="text">${escapeHtml(clipPreview(clip.content))}</div>
        <div class="meta">${relativeTime(clip.last_used_at || clip.created_at)} · 使用 ${clip.use_count} 次</div>
      </div>
      <span class="meta">回车复制</span>
    </article>
  `).join('');
}

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

async function copySelected() {
  const clip = clips[selectedIndex];
  if (clip) {
    await window.clipnest.copy(clip.id);
  }
}

async function toggleFavorite(index = selectedIndex) {
  const clip = clips[index];
  if (!clip) return;
  await window.clipnest.favorite(clip.id, !clip.favorite);
  await refresh();
}

searchInput.addEventListener('input', () => {
  selectedIndex = 0;
  refresh();
});

document.addEventListener('keydown', async (event) => {
  if (event.key === 'Escape') {
    await window.clipnest.hide();
  } else if (event.key === 'ArrowDown') {
    event.preventDefault();
    selectedIndex = Math.min(clips.length - 1, selectedIndex + 1);
    render();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    selectedIndex = Math.max(0, selectedIndex - 1);
    render();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    await copySelected();
  } else if (event.ctrlKey && event.key.toLowerCase() === 'f') {
    event.preventDefault();
    await toggleFavorite();
  }
});

clipList.addEventListener('click', async (event) => {
  const item = event.target.closest('.clip-item');
  if (!item) return;
  const index = Number(item.dataset.index);
  if (event.target.dataset.action === 'favorite') {
    await toggleFavorite(index);
    return;
  }
  selectedIndex = index;
  await copySelected();
});

window.clipnest.onClipsUpdated(refresh);
refresh();
