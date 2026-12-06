const express = require('express');
const session = require('express-session');
const PgStore = require('connect-pg-simple')(session);
const bcrypt = require('bcryptjs');
const path = require('path');
const { createWorkoutRoutes } = require('./workoutRoutes');
const { createWorkoutLoggerRoutes } = require('./workoutLoggerRoutes');
const { createWeightRoutes } = require('./weightRoutes');
const { createTestimonialRoutes } = require('./testimonialRoutes');
function createApp({pool, secret, secure = false}) {
  const app = express();
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
  app.use(express.json({limit:'16kb'}));
  app.use(session({store:new PgStore({pool, pruneSessionInterval:false}), secret, resave:false, saveUninitialized:false, name:'corenest.sid', cookie:{httpOnly:true,sameSite:'lax',secure,maxAge:86400000}}));
  app.use('/api', (req,res,next) => {res.set('Cache-Control','no-store'); if ((req.method === 'POST' || req.method === 'PUT') && !req.is('application/json')) return res.status(415).json({message:'JSON required'}); next();});
  const route = fn => (req,res,next) => Promise.resolve(fn(req,res)).catch(next);
  const validEmail = e => typeof e === 'string' && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  app.post('/api/register', route(async (req,res) => {
    const {name,email,password,confirmPassword} = req.body || {};
    if(typeof name !== 'string' || !name.trim() || name.trim().length > 100 || !validEmail(email) || typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password)>72 || password !== confirmPassword) return res.status(400).json({message:'Enter a valid name, email and matching password (8+ characters, max 72 bytes).'});
    const hash = await bcrypt.hash(password,12);
    try { await pool.query('INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3)',[name.trim(),email.toLowerCase(),hash]); }
    catch(e) {if(e.code==='23505') return res.status(409).json({message:'Email already registered'}); throw e;}
    res.status(201).json({message:'Account created'});
  }));
  app.post('/api/login', route(async (req,res) => {
    const {email,password} = req.body || {};
    if(!validEmail(email)||typeof password !== 'string'||!password||Buffer.byteLength(password)>72) return res.status(400).json({message:'Invalid credentials'});
    const {rows} = await pool.query('SELECT id,password_hash FROM users WHERE email=$1',[email.toLowerCase()]);
    if(!rows.length || !await bcrypt.compare(password,rows[0].password_hash)) return res.status(401).json({message:'Invalid email or password'});
    await new Promise((resolve,reject)=>req.session.regenerate(e=>e?reject(e):resolve()));
    req.session.userId=rows[0].id;
    await new Promise((resolve,reject)=>req.session.save(e=>e?reject(e):resolve()));
    res.json({message:'Logged in'});
  }));
  app.get('/api/me',route(async(req,res)=>{
    if(!req.session.userId) return res.status(401).json({message:'Not logged in'});
    const {rows}=await pool.query('SELECT id,name,email FROM users WHERE id=$1',[req.session.userId]);
    if(!rows.length) return res.status(401).json({message:'Not logged in'});
    res.json(rows[0]);
  }));
  app.post('/api/logout',route(async(req,res)=>{
    await new Promise((resolve,reject)=>req.session.destroy(e=>e?reject(e):resolve()));
    res.clearCookie('corenest.sid',{httpOnly:true,sameSite:'lax',secure});res.json({message:'Logged out'});
  }));
  app.use('/api/workouts', createWorkoutRoutes(pool));
app.use('/api/workout-logs', createWorkoutLoggerRoutes(pool));
app.use('/api/testimonials', createTestimonialRoutes(pool));
app.use('/api/weights', createWeightRoutes(pool));
  app.get('/WorkoutLoggerr.html', (req, res) => {
    res.sendFile(path.join(__dirname, '../Frontend/WorkoutLogger.html'));
  });
  app.use(express.static(path.join(__dirname,'../Frontend')));
  app.use((err,req,res,next)=>{console.error(err.message);res.status(err.status===400?400:500).json({message:'Request failed'});});
  return app;
}
module.exports={createApp};
