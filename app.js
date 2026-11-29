(() => {
  "use strict";
  const COLORS=["red","green","yellow","blue"];
  const LABELS={red:"Ruby",green:"Jade",yellow:"Gold",blue:"Sapphire"};
  const SWATCH={red:"#ef5961",green:"#42c69a",yellow:"#f0bb4d",blue:"#6498f2"};
  // 52 squares around the classic cross-shaped board.
  const TRACK=[[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]];
  const START={red:0,green:13,yellow:26,blue:39};
  const START_CELL={red:0,green:13,yellow:26,blue:39};
  const LANES={red:[[7,1],[7,2],[7,3],[7,4],[7,5]],green:[[1,7],[2,7],[3,7],[4,7],[5,7]],yellow:[[7,13],[7,12],[7,11],[7,10],[7,9]],blue:[[13,7],[12,7],[11,7],[10,7],[9,7]]};
  const SAFE=new Set([0,8,13,21,26,34,39,47]);
  const HOME={red:[1,1,2,2],green:[1,10,2,2],yellow:[10,10,2,2],blue:[10,1,2,2]};
  const $=s=>document.querySelector(s);
  const board=$("#board"),toast=$("#toast");
  let count=4,mode="friends",players=[],turn=0,rolled=null,gameStarted=false,gameOver=false,turns=0,sound=true,toastTimer;
  function setupBoard(){
    board.innerHTML="";
    TRACK.forEach(([r,c],i)=>{const e=document.createElement("div");e.className="cell track"+(SAFE.has(i)?" safe":"");e.style.gridArea=`${r+1}/${c+1}`;e.dataset.track=i;board.append(e)});
    COLORS.forEach(color=>LANES[color].forEach(([r,c])=>{const e=document.createElement("div");e.className=`cell lane ${color}`;e.style.gridArea=`${r+1}/${c+1}`;board.append(e)}));
    COLORS.forEach(color=>{const b=document.createElement("div");b.className=`base ${color}`;b.innerHTML=`<div class="base-inner">${[0,1,2,3].map(i=>`<div class="base-slot" data-base="${color}" data-token="${i}"></div>`).join("")}</div>`;board.append(b)});
    const center=document.createElement("div");center.className="center-home";board.append(center);
    COLORS.forEach(color=>{const [r,c,rs,cs]=HOME[color];const goal=document.createElement("div");goal.className=`cell lane ${color}`;goal.style.gridArea=`${r+1}/${c+1}/span ${rs}/span ${cs}`;goal.style.borderRadius="50%";board.append(goal)});
  }
  function renderSetup(){const names=["Ruby","Jade","Gold","Sapphire"];$("#playerList").innerHTML=COLORS.slice(0,count).map((c,i)=>`<div class="player-row"><i class="player-swatch" style="background:${SWATCH[c]}"></i><input aria-label="${LABELS[c]} player name" data-player="${i}" maxlength="14" value="${names[i]}"><small>${mode==="computer"&&i>0?"CPU":"PLAYER "+(i+1)}</small></div>`).join("");$("#playersOnline").textContent=count+" PLAYERS";}
  function startGame(){players=COLORS.slice(0,count).map((color,i)=>({color,name:document.querySelector(`[data-player="${i}"]`)?.value.trim()||LABELS[color],cpu:mode==="computer"&&i>0,pawns:[-1,-1,-1,-1]}));turn=0;turns=0;rolled=null;gameStarted=true;gameOver=false;$("#winOverlay").hidden=true;$("#turnNumber").textContent="TURN 01";$("#moveStatus").textContent="Roll a 6 to bring a pawn out.";render();say("The board is yours. Good luck!");}
  function globalPos(p,step){return (START[p.color]+step)%52}
  function pawnHome(p){return p.pawns.filter(x=>x===57).length}
  function nextPlayer(){if(gameOver)return;rolled=null;turn=(turn+1)%players.length;turns++;$("#turnNumber").textContent="TURN "+String(turns+1).padStart(2,"0");render();if(players[turn].cpu)setTimeout(cpuTurn,650);}
  function persistGame(){try{localStorage.setItem("ludo-royale-game",JSON.stringify({players,turn,turns,gameOver,count,mode}))}catch{}}
  function render(){
    if(!players.length){$("#activePlayer").textContent="Ready when you are";$("#rollBtn").disabled=true;$("#diceHint").innerHTML="Start a game to roll<span>Tap the dice or press Space</span>";$("#moveStatus").textContent="Choose your players, then start.";board.querySelectorAll(".token").forEach(e=>e.remove());return}
    const p=players[turn];$("#activePlayer").innerHTML=`<i class="player-swatch" style="background:${SWATCH[p.color]};color:${SWATCH[p.color]}"></i>${p.name}${p.cpu?' <small style="color:#8690a0;font:10px var(--body)">(CPU)</small>':''}`;
    $("#diceFace").textContent=rolled?["","⚀","⚁","⚂","⚃","⚄","⚅"][rolled]:"⚄";$("#rollBtn").disabled=!gameStarted||gameOver||rolled!==null;
    $("#diceHint").innerHTML=rolled?`You rolled a <b>${rolled}</b><span>${validMoves(p,rolled).length?"Choose a glowing pawn":"No valid move"}</span>`:gameStarted?"Roll to begin your turn<span>Tap the dice or press Space</span>":"Start a game to roll<span>Tap the dice or press Space</span>";
    $("#moveStatus").textContent=!gameStarted?"Choose your players, then start.":gameOver?"Game over — play again?":rolled?validMoves(p,rolled).length?"Select one of your glowing pawns.":"No legal move. Turn passes shortly.":"Roll a 6 to bring a pawn out.";
    board.querySelectorAll(".token").forEach(e=>e.remove());
    players.forEach((pl,pi)=>pl.pawns.forEach((step,ti)=>{const token=document.createElement("button");token.className=`token ${pl.color}`;token.dataset.player=pi;token.dataset.pawn=ti;token.textContent=ti+1;token.setAttribute("aria-label",`${pl.name} pawn ${ti+1}${step===57?", home":""}`);let r,c;
      if(step<0){const slots=[...board.querySelectorAll(`.base-slot[data-base="${pl.color}"]`)];const rect=slots[ti].getBoundingClientRect(),br=board.getBoundingClientRect();token.style.position="absolute";token.style.left=((rect.left-br.left+rect.width/2)/br.width*100)+"%";token.style.top=((rect.top-br.top+rect.height/2)/br.height*100)+"%";token.style.transform="translate(-50%,-50%)";token.style.width="5.3%";token.style.height="5.3%";}
      else if(step<=51){[r,c]=TRACK[globalPos(pl,step)];placeToken(token,r,c,pi,ti)}
      else if(step<=56){[r,c]=LANES[pl.color][step-52];placeToken(token,r,c,pi,ti)}
      else { [r,c]=LANES[pl.color][4]; placeToken(token,r,c,pi,ti); token.style.outline="2px solid #fff"; }
      if(rolled&&pi===turn&&validMoves(pl,rolled).includes(ti))token.classList.add("movable");
      token.addEventListener("click",()=>movePawn(pi,ti));board.append(token);
    }));
    persistGame();
  }
  function placeToken(el,r,c,pi,ti){const same=[];players.forEach((pl,pj)=>pl.pawns.forEach((s,tj)=>{if(s>=0&&s<=51){const [rr,cc]=TRACK[globalPos(pl,s)];if(rr===r&&cc===c)same.push([pj,tj])}}));const idx=Math.max(0,same.findIndex(x=>x[0]===pi&&x[1]===ti));const offsets=[[0,0],[-18,-18],[18,-18],[-18,18],[18,18]][idx%5];el.style.position="absolute";el.style.left=((c+.5)/15*100+offsets[0]*.12)+"%";el.style.top=((r+.5)/15*100+offsets[1]*.12)+"%";el.style.transform="translate(-50%,-50%)";el.style.width="5.3%";el.style.height="5.3%";}
  function validMoves(p,d){return p.pawns.map((s,i)=>s<57&&(s===-1?d===6:s+d<=57)?i:-1).filter(i=>i>=0)}
  function movePawn(pi,ti){if(!gameStarted||rolled===null||pi!==turn||!validMoves(players[turn],rolled).includes(ti))return;const p=players[turn],old=p.pawns[ti],d=rolled,attacker=board.querySelector(`[data-player="${pi}"][data-pawn="${ti}"]`),attackerRect=attacker?.getBoundingClientRect(),boardRect=board.getBoundingClientRect(),launchPoint=attackerRect?{x:attackerRect.left+attackerRect.width/2-boardRect.left,y:attackerRect.top+attackerRect.height/2-boardRect.top}:null;p.pawns[ti]=old===-1?0:old+d;let msg=`${p.name} moved pawn ${ti+1}.`;
    if(p.pawns[ti]===57)msg=`${p.name} brought a pawn home!`;
    let captured=0;const victims=[];if(p.pawns[ti]<=51){const pos=globalPos(p,p.pawns[ti]);if(!SAFE.has(pos)){players.forEach((other,oi)=>{if(oi===pi)return;other.pawns=other.pawns.map((step,index)=>{if(step>=0&&step<=51&&globalPos(other,step)===pos){captured++;victims.push({color:other.color,index});return -1}return step})})}}
    if(captured){msg+=` Captured ${captured} rival pawn${captured>1?"s":""}! Sticker attack!`;beep(660)}
    if(pawnHome(p)===4){gameOver=true;$("#winnerText").textContent=p.name+" wins!";$("#winOverlay").hidden=false;$("#moveStatus").textContent="All four pawns reached home. Victory!";$("#rollBtn").disabled=true;render();say(p.name+" rules the board!");return}
    const extra=d===6||captured>0||p.pawns[ti]===57;$("#moveStatus").textContent=msg;rolled=null;render();animatePawnMove(pi,ti,launchPoint);victims.forEach((victim,index)=>setTimeout(()=>fireSticker(launchPoint,victim.color,victim.index),index*130));say(msg);if(extra){setTimeout(()=>{render();if(p.cpu)setTimeout(cpuTurn,500)},850)}else setTimeout(nextPlayer,850);
  }
  function animatePawnMove(pi,ti,from){if(!from)return;const token=board.querySelector(`[data-player="${pi}"][data-pawn="${ti}"]`);if(!token)return;const rect=token.getBoundingClientRect(),box=board.getBoundingClientRect(),to={x:rect.left+rect.width/2-box.left,y:rect.top+rect.height/2-box.top};const dx=from.x-to.x,dy=from.y-to.y;token.animate([{transform:`translate(${dx}px,${dy}px) translate(-50%,-50%) scale(.82)`,filter:"brightness(1.3)"},{offset:.7,transform:`translate(${dx*.18}px,${dy*.18}px) translate(-50%,-50%) scale(1.12)`},{transform:"translate(-50%,-50%) scale(1)",filter:"brightness(1)"}],{duration:520,easing:"cubic-bezier(.2,.8,.2,1)"});}
  function fireSticker(from,color,index){if(!from)return;const slot=board.querySelector(`.base-slot[data-base="${color}"][data-token="${index}"]`);if(!slot)return;const box=board.getBoundingClientRect(),rect=slot.getBoundingClientRect(),target={x:rect.left+rect.width/2-box.left,y:rect.top+rect.height/2-box.top};const sticker=document.createElement("span");sticker.className="sticker-shot";sticker.textContent=["💥","💌","🎯","⭐","👑"][Math.floor(Math.random()*5)];sticker.setAttribute("aria-hidden","true");sticker.style.left=from.x+"px";sticker.style.top=from.y+"px";board.append(sticker);const flight=sticker.animate([{left:from.x+"px",top:from.y+"px",transform:"translate(-50%,-50%) scale(.35) rotate(-25deg)"},{offset:.68,left:(from.x+(target.x-from.x)*.68)+"px",top:(from.y+(target.y-from.y)*.68-22)+"px",transform:"translate(-50%,-50%) scale(1.25) rotate(18deg)"},{left:target.x+"px",top:target.y+"px",transform:"translate(-50%,-50%) scale(.7) rotate(40deg)"}],{duration:760,easing:"cubic-bezier(.2,.75,.25,1)"});flight.onfinish=()=>{sticker.animate([{transform:"translate(-50%,-50%) scale(.7)"},{transform:"translate(-50%,-50%) scale(1.8)",opacity:0}],{duration:200}).onfinish=()=>sticker.remove()};}
  function roll(){if(!gameStarted||gameOver||rolled!==null||players[turn]?.cpu)return;doRoll(false)}
  function doRoll(cpu){const p=players[turn];if(!p)return;const btn=$("#rollBtn");btn.classList.remove("rolling");void btn.offsetWidth;btn.classList.add("rolling");const d=1+Math.floor(Math.random()*6);rolled=d;$("#diceFace").textContent="⚅";if(sound)beep(430);setTimeout(()=>{$("#diceFace").textContent=["","⚀","⚁","⚂","⚃","⚄","⚅"][d];btn.classList.remove("rolling");render();const moves=validMoves(p,d);if(!moves.length){$("#moveStatus").textContent=d===6?"No pawn can move yet — roll again.":"No legal move. Passing turn…";if(d===6)setTimeout(()=>{rolled=null;render()},850);else setTimeout(nextPlayer,900);return}if(cpu){const pick=chooseCpuMove(p,moves,d);setTimeout(()=>movePawn(turn,pick),550)}},350);}
  function chooseCpuMove(p,moves,d){const score=i=>{const s=p.pawns[i];if(s===-1)return 30;if(s+d===57)return 100;if(s+d>51)return 20+(s+d);const pos=(START[p.color]+s+d)%52;let value=10+s;if(players.some((o,oi)=>oi!==turn&&o.pawns.some(x=>x>=0&&x<=51&&globalPos(o,x)===pos&&!SAFE.has(pos))))value+=75;if(SAFE.has(pos))value+=15;if(d===6)value+=5;return value};return moves.sort((a,b)=>score(b)-score(a))[0];}
  function cpuTurn(){if(gameOver||!players[turn]?.cpu)return;doRoll(true);}
  function say(text){toast.textContent=text;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),1900)}
  function beep(freq){if(!sound)return;try{const ctx=new(window.AudioContext||window.webkitAudioContext)(),o=ctx.createOscillator(),g=ctx.createGain();o.type="sine";o.frequency.value=freq;g.gain.setValueAtTime(.08,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.13);o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.14);o.onended=()=>ctx.close()}catch{}}
  $("#playerCount").addEventListener("click",e=>{const b=e.target.closest("[data-count]");if(!b)return;count=+b.dataset.count;$("#playerCount").querySelectorAll("button").forEach(x=>x.classList.toggle("selected",x===b));renderSetup()});
  $("#modeSelect").addEventListener("change",e=>{mode=e.target.value;renderSetup()});
  $("#startBtn").addEventListener("click",startGame);$("#newGameBtn").addEventListener("click",startGame);$("#resetBtn").addEventListener("click",()=>{if(gameStarted)startGame();else say("Set up your players first.")});$("#playAgainBtn").addEventListener("click",startGame);$("#rollBtn").addEventListener("click",roll);
  $("#soundBtn").addEventListener("click",e=>{sound=!sound;e.currentTarget.textContent=sound?"♫":"♪";say(sound?"Sound on":"Sound off")});
  document.addEventListener("keydown",e=>{if((e.code==="Space"||e.code==="Enter")&&!e.target.matches("input,select,button")){e.preventDefault();roll()}});
  setupBoard();renderSetup();render();
  // Restore a friendly default game on first load and save its settings locally.
  $("#startBtn").addEventListener("click",()=>{try{localStorage.setItem("ludo-royale-settings",JSON.stringify({count,mode}))}catch{}});
  try{const saved=JSON.parse(localStorage.getItem("ludo-royale-settings")||"null");if(saved){count=Math.min(4,Math.max(2,saved.count||4));mode=saved.mode==="computer"?"computer":"friends";$("#playerCount").querySelectorAll("button").forEach(b=>b.classList.toggle("selected",+b.dataset.count===count));$("#modeSelect").value=mode;renderSetup()}}catch{}
  try{const saved=JSON.parse(localStorage.getItem("ludo-royale-game")||"null");if(saved&&Array.isArray(saved.players)&&saved.players.length>=2){players=saved.players;turn=Math.max(0,Math.min(saved.turn||0,players.length-1));turns=saved.turns||0;gameOver=!!saved.gameOver;gameStarted=true;count=players.length;mode=players.some(p=>p.cpu)?"computer":"friends";$("#playerCount").querySelectorAll("button").forEach(b=>b.classList.toggle("selected",+b.dataset.count===count));$("#modeSelect").value=mode;renderSetup();render();if(gameOver){const champion=players.find(p=>pawnHome(p)===4);if(champion){$("#winnerText").textContent=champion.name+" wins!";$("#winOverlay").hidden=false}}}}catch{}
})();