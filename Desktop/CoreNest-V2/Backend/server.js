require('dotenv').config();
const {Pool}=require('pg');
const {createApp}=require('./app');
const fs=require('fs');
const path=require('path');
async function main(){
 if(!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in .env');
 const pool=new Pool({connectionString:process.env.DATABASE_URL});
 await pool.query(fs.readFileSync(path.join(__dirname,'../Database/schema.sql'),'utf8'));
 const app=createApp({pool,secret:process.env.SESSION_SECRET,secure:process.env.NODE_ENV==='production'});
 app.listen(process.env.PORT||3000,()=>console.log('CoreNest running on http://localhost:'+(process.env.PORT||3000)));
}
main().catch(e=>{console.error(e.message);process.exit(1)});
