const panel=document.getElementById('accountPanel');
document.getElementById('profileToggle').addEventListener('click',async()=>{
 try{const r=await fetch('/api/me');if(r.status===401){location.href='login.html';return;}if(!r.ok)throw Error();const user=await r.json();document.getElementById('accountName').textContent=user.name+' — '+user.email;panel.hidden=!panel.hidden;}catch{alert('Cannot connect to CoreNest server');}
});
document.getElementById('logoutButton').addEventListener('click',async()=>{try{const r=await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!r.ok)throw Error();location.href='index.html';}catch{alert('Logout failed');}});
