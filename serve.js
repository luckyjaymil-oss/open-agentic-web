// Static server with CORS on public agent files (spec: cross-origin artifacts need CORS).
const http=require("http"),fs=require("fs"),path=require("path");
const root=__dirname,port=process.env.PORT||8080;
const types={".html":"text/html",".js":"text/javascript",".json":"application/json",".md":"text/markdown"};
http.createServer((req,res)=>{
  let p=decodeURIComponent(req.url.split("?")[0]); if(p==="/")p="/index.html";
  const file=path.join(root,p);
  if(!file.startsWith(root)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);return res.end("not found");}
  res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream",
    "Access-Control-Allow-Origin":"*"});
  fs.createReadStream(file).pipe(res);
}).listen(port,()=>console.log("Opportunity Scout at http://127.0.0.1:"+port+"/"));
