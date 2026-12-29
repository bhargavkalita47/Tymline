import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const port=Number(process.env.PORT||4173)
createServer(async(_,res)=>{
  res.setHeader('content-type','text/html; charset=utf-8')
  res.end(await readFile('dist/index.html'))
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
