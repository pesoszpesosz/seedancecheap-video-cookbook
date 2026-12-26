'use strict';
function matchPlan({first, second, shape, place, size, seconds, fps}) {
  const subjectA = first.trim();
  const subjectB = second.trim();
  if (!subjectA || !subjectB) return null;
  const n = seconds * fps;
  const framing = 'Frame the ' + shape + ' at ' + size + '% of image width, centered ' + place +
    '% from the left and halfway down. Lock the camera.';
  return {
    duration: (2 * seconds) + '-second edit',
    a: subjectA + '. ' + framing + ' End with the outline clear and still for half a second.',
    b: subjectB + '. ' + framing + ' Begin with the outline clear and still for half a second.',
    cut: 'Use ' + seconds + ' s per shot at ' + fps + ' fps. With frames numbered from 1, cut directly from A on frame ' +
      n + ' to B on frame ' + (n + 1) + '. End on frame ' + (2 * n) + '.'
  };
}

function exampleURL(source) {
  const url = new URL('https://seedancecheap.com/examples/paper-boat?utm_source=github&utm_medium=referral&utm_campaign=match_cut');
  if (['blogger', 'wordpress', 'youtube', 'mastodon', 'facebook'].includes(source)) url.searchParams.set('utm_source', source);
  return url.href;
}

function builderURL(source) {
  const url = new URL(exampleURL(source));
  url.pathname = '/characters';
  url.searchParams.set('utm_content','character_builder');
  url.hash = 'builder';
  return url.href;
}

function ratesURL(source) {
  const url = new URL(exampleURL(source));
  url.pathname = '/studio2/';
  url.hash = 'models';
  return url.href;
}

if (typeof module !== 'undefined') module.exports = {matchPlan, exampleURL, builderURL, ratesURL};
if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const shapes = {oval:'M-48 0a48 32 0 1 1 96 0a48 32 0 1 1 -96 0', rectangle:'M-48 -32H48V32H-48Z', triangle:'M0 -43L48 43H-48Z'};
  const refresh = () => {
    const data = Object.fromEntries(['first','second','shape','place','size','seconds','fps'].map(id => [id, $(id).value]));
    const plan = matchPlan(data);
    $('percent').textContent = data.size + '%';
    const transform = 'translate(' + 4.8 * data.place + ' 126) scale(' + data.size / 20 + ')';
    for (const g of document.querySelectorAll('.guide,.mask')) {
      const shown = g.classList.contains('guide') === (data.shape === 'circle');
      g.setAttribute('visibility',shown ? 'visible' : 'hidden');
      g.setAttribute('transform',transform);
      if (shown && data.shape !== 'circle') g.querySelector('path').setAttribute('d',shapes[data.shape]);
    }
    $('status').textContent = plan ? '' : 'Enter both subjects to create your plan.';
    $('save').disabled = $('copy').disabled = !plan;
    for (const key of ['a','b','cut','duration']) $(key).textContent = plan?.[key] || '';
  };
  const notes = () => [$('duration').textContent,'Shot A\n' + $('a').textContent,'Shot B\n' + $('b').textContent,
    $('cut').textContent,'SeedanceCheap  /  Match cut planner'].join('\n\n');
  $('settings').addEventListener('input',refresh);
  $('settings').addEventListener('submit',e => e.preventDefault());
  const source = new URLSearchParams(location.search).get('from');
  $('example').href = exampleURL(source);
  $('builder').href = builderURL(source);
  $('rates').href = ratesURL(source);
  $('copy').addEventListener('click',async () => {
    try { await navigator.clipboard.writeText(notes()); $('status').textContent='Plan copied.'; }
    catch { $('status').textContent='Clipboard unavailable. Download your plan as text.'; }
  });
  $('save').addEventListener('click',() => {
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([notes()],{type:'text/plain;charset=utf-8'}));
    link.download='match-cut-plan.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),30000);
  });
  refresh();
}
