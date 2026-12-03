document.getElementById('loginForm').addEventListener('submit',async e=>{
 e.preventDefault();const msg=document.getElementById('authMessage');const button=e.target.querySelector('button');button.disabled=true;
 try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:document.getElementById('mail').value,password:document.getElementById('pass').value})});const data=await r.json();if(!r.ok)throw new Error(data.message);location.href='index.html';}catch(err){msg.textContent=err.message;}finally{button.disabled=false;}
});
