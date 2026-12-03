document.getElementById('registerForm').addEventListener('submit',async e=>{
 e.preventDefault();const msg=document.getElementById('authMessage');const button=e.target.querySelector('button');button.disabled=true;
 try{const r=await fetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:document.getElementById('mail').value,password:document.getElementById('pass').value,name:document.getElementById('name').value,confirmPassword:document.getElementById('confirmpass').value})});const data=await r.json();if(!r.ok)throw new Error(data.message);location.href='login.html';}catch(err){msg.textContent=err.message;}finally{button.disabled=false;}
});
