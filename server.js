import 'dotenv/config';
import express from 'express';
import {rateLimit} from 'express-rate-limit';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {label,int,rates,checkout} from './domain.js';
const secret=process.env.JWT_SECRET;
if(!secret||secret.length<32||secret==='replace-with-random-secret')throw Error('Set a unique JWT_SECRET');
const app=express();app.disable('x-powered-by');app.use(express.json({limit:'32kb'}));
const User=mongoose.model('User',new mongoose.Schema({username:{type:String,unique:true},password:{type:String,select:false},role:{type:String,enum:['admin','cashier']}}));
const Store=mongoose.model('Store',new mongoose.Schema({_id:String,revision:{type:Number,default:0},data:mongoose.Schema.Types.Mixed},{minimize:false}));
const empty={products:[],categories:['General'],suppliers:[],customers:[],sales:[]};
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const need=(condition,message)=>{if(!condition)throw fail(message)};
const pass=v=>typeof v==='string'&&v.length>=12&&Buffer.byteLength(v)<=72;
const userName=v=>typeof v==='string'&&/^[a-zA-Z0-9_]{3,24}$/.test(v);
const limit=(n,ms)=>rateLimit({limit:n,windowMs:ms,message:{error:'Too many requests'}});
app.post('/api/login',limit(30,900000),wrap(async(req,res)=>{
 const b=req.body||{};need(userName(b.username)&&pass(b.password),'Invalid credentials');
 const u=await User.findOne({username:b.username.toLowerCase()}).select('+password');
 if(!u||!await bcrypt.compare(b.password,u.password))throw fail('Invalid credentials',401);
 res.json({token:jwt.sign({sub:String(u._id)},secret,{expiresIn:'2h',algorithm:'HS256'}),username:u.username,role:u.role});
}));
app.use('/api',wrap(async(req,res,next)=>{let id;try{id=jwt.verify(req.headers.authorization?.split(' ')[1],secret,{algorithms:['HS256']}).sub}catch{throw fail('Sign in required',401)}const u=await User.findById(id);if(!u)throw fail('Sign in required',401);req.user=u;next()}));
app.use('/api',limit(240,60000));
const admin=(req,res,next)=>req.user.role==='admin'?next():next(fail('Admin access required',403));
async function mutate(fn){
 for(let i=0;i<8;i++){
 const doc=await Store.findById('demo').lean();const result=fn(doc.data);
 if(result.reused)return result.value;
 const r=await Store.updateOne({_id:'demo',revision:doc.revision},{$set:{data:result.state},$inc:{revision:1}});
 if(r.modifiedCount===1)return result.value;
 }throw fail('Store changed concurrently. Retry.',409);
}
const view=(d,role)=>role==='admin'?d:{products:d.products.map(({cost,...p})=>p),categories:d.categories,customers:d.customers};
const receipt=s=>{const {grossProfit,requestId,...r}=s;return {...r,lines:r.lines.map(({cost,...l})=>l)}};
app.get('/api/store',wrap(async(req,res)=>res.json(view((await Store.findById('demo').lean()).data,req.user.role))));
app.get('/api/staff',admin,wrap(async(req,res)=>res.json(await User.find().select('username role').limit(50))));
app.post('/api/staff',admin,wrap(async(req,res)=>{
 const b=req.body||{};need(userName(b.username)&&pass(b.password),'Use a valid username and password of 12–72 bytes');need(await User.countDocuments()<50,'Demo staff limit reached');
 const u=await User.create({username:b.username.toLowerCase(),password:await bcrypt.hash(b.password,12),role:'cashier'});res.status(201).json({username:u.username,role:u.role});
}));
app.post('/api/catalog/:type',admin,wrap(async(req,res)=>{
 const type=req.params.type;need(['categories','suppliers','customers'].includes(type),'Invalid catalog');const name=label(req.body?.name);need(name,'Enter a fictional name');
 await mutate(d=>{need(d[type].length<100,'Demo catalog limit reached');need(!d[type].some(x=>x.toLowerCase()===name.toLowerCase()),'Already exists');return {state:{...d,[type]:[...d[type],name]},value:true}});res.status(201).json({ok:true});
}));
app.post('/api/sample',admin,wrap(async(req,res)=>{
 const sample=[['Notebook','DEMO-001','890000000001','Stationery',6500,4000,30,5,12],['Desk pen','DEMO-002','890000000002','Stationery',2500,1200,45,10,18],['Storage box','DEMO-003','890000000003','Home',19900,12000,4,5,18],['Water bottle','DEMO-004','890000000004','Home',24900,15000,20,5,18],['Canvas pouch','DEMO-005','890000000005','Accessories',12900,7500,12,4,5],['USB cable','DEMO-006','890000000006','Accessories',29900,17000,3,5,18]].map(([name,sku,barcode,category,price,cost,stock,low,gst])=>({id:randomUUID(),name,sku,barcode,category,price,cost,stock,low,gst,supplier:'Sample Supplier',active:true}));
 await mutate(d=>{need(!d.products.length&&!d.sales.length,'Sample inventory is available only for an empty store');const categories=[...new Set([...d.categories,...sample.map(p=>p.category)])],suppliers=[...new Set([...d.suppliers,'Sample Supplier'])],customers=[...new Set([...d.customers,'Sample Customer'])];need(categories.length<=100&&suppliers.length<=100&&customers.length<=100,'Demo catalog limit reached');return {state:{...d,products:sample,categories,suppliers,customers},value:true}});res.status(201).json({ok:true});
}));
app.post('/api/products',admin,wrap(async(req,res)=>{
 const b=req.body||{},name=label(b.name),sku=label(b.sku,40),barcode=label(b.barcode,40)||'',id=randomUUID();
 need(name&&sku&&int(b.price,1,100000000)&&int(b.cost,0,100000000)&&int(b.stock,0,100000)&&int(b.low,0,100000)&&rates.includes(b.gst),'Invalid product fields');
 const p={id,name,sku,barcode,category:b.category,supplier:b.supplier||'',price:b.price,cost:b.cost,stock:b.stock,low:b.low,gst:b.gst,active:true};
 await mutate(d=>{need(d.products.length<300,'Demo product limit reached');need(d.categories.includes(p.category)&&(!p.supplier||d.suppliers.includes(p.supplier)),'Select valid category/supplier');need(!d.products.some(x=>x.sku.toLowerCase()===sku.toLowerCase()||(barcode&&x.barcode===barcode)),'Duplicate SKU or barcode');return {state:{...d,products:[...d.products,p]},value:true}});res.status(201).json(p);
}));
app.patch('/api/products/:id',admin,wrap(async(req,res)=>{
 const b=req.body||{};need(int(b.delta,-100000,100000)&&b.delta!==0,'Enter a nonzero stock adjustment');
 const p=await mutate(d=>{const p=d.products.find(x=>x.id===req.params.id);need(p,'Product not found');const stock=p.stock+b.delta;need(int(stock,0,100000),'Invalid resulting stock');const next={...p,stock};return {state:{...d,products:d.products.map(x=>x.id===p.id?next:x)},value:next}});res.json(p);
}));
app.post('/api/sales',wrap(async(req,res)=>{
 const b=req.body||{},requestId=label(b.requestId,80);need(requestId&&/^[a-f0-9-]{36}$/i.test(requestId),'Invalid checkout ID');
 const meta={id:randomUUID(),requestId,customer:label(b.customer)||'Walk-in',cashier:req.user.username,createdAt:new Date().toISOString()};
 const sale=await mutate(d=>{need(meta.customer==='Walk-in'||d.customers.includes(meta.customer),'Unknown customer');let r;try{r=checkout(d,b.cart,meta)}catch(e){throw fail(e.message)}return {state:r.state,value:r.sale,reused:r.reused}});res.status(201).json(receipt(sale));
}));
app.get('/api/sales',wrap(async(req,res)=>{const d=(await Store.findById('demo').lean()).data;res.json(req.user.role==='admin'?d.sales:d.sales.filter(s=>s.cashier===req.user.username).map(receipt))}));
app.use('/api',(req,res)=>res.status(404).json({error:'Not found'}));
app.use(express.static('dist'));app.get('*',(req,res)=>res.sendFile(path.resolve('dist/index.html')));
app.use((err,req,res,next)=>{const status=err.code===11000?409:err.status>=400&&err.status<500?err.status:500;res.status(status).json({error:status===500?'Request could not be completed':err.code===11000?'Already exists':err.message})});
await mongoose.connect(process.env.MONGODB_URI);await User.init();await Store.updateOne({_id:'demo'},{$setOnInsert:{revision:0,data:empty}},{upsert:true});
if(!await User.exists({role:'admin'})){if(!pass(process.env.ADMIN_PASSWORD)||process.env.ADMIN_PASSWORD==='replace-with-unique-password')throw Error('Set a unique ADMIN_PASSWORD (12–72 bytes)');await User.create({username:'admin',password:await bcrypt.hash(process.env.ADMIN_PASSWORD,12),role:'admin'})}
app.listen(Number(process.env.PORT||3004),process.env.HOST||'127.0.0.1',()=>console.log('StockFlow Pro ready'));
