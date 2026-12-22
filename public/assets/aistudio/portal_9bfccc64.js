// PARENT APP side (not part of the game file)
function openGrounds(onReturn) {
  const f = document.createElement('iframe');
  f.src = 'play_grounds-v3.html';
  f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:9999';
  document.body.appendChild(f);
  function listen(e) {
    if (e.source !== f.contentWindow || !e.data?.portal) return;
    const coins = f.contentWindow.GroundsCoins || 0;
    removeEventListener('message', listen);
    f.remove();
    onReturn(e.data.portal, coins);   // 'Castle' or 'App'
  }
  addEventListener('message', listen);
}
// GAME side
document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{parent.postMessage({portal:b.dataset.p},'*');say('Portal to Gemini Castle App - Coming Soon')});
function pay(n){coins+=n;const p=document.createElement('div');p.className='pop';p.textContent='+'+n;document.body.append(p);setTimeout(()=>p.remove(),900);$('#coins').textContent='🪙 '+coins;window.GroundsCoins=coins;dispatchEvent(new CustomEvent('grounds:coins',{detail:coins}))}
