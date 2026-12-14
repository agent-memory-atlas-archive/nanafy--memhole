import {ansi,memoryField} from './footer.mjs';

process.stdout.on('error',()=>{});
async function readWidth() {
  let w = parseInt(process.env.COLUMNS || "", 10) || 0;
  if (!process.stdin.isTTY) {
    const raw = await new Promise((resolve) => {
      let buf = "", done = false;
      const finish = () => { if (done) return; done = true; clearTimeout(t); process.stdin.destroy(); resolve(buf); };
      const t = setTimeout(finish, 50);
      process.stdin.setEncoding("utf8");
      process.stdin.on("data", (c) => { buf += c; if (buf.length > 65536) finish(); });
      process.stdin.on("end", finish);
      process.stdin.on("error", finish);
      process.stdin.resume();
    });
    try {
      const n = Number(JSON.parse(raw)?.terminal_width);
      if (Number.isFinite(n) && n > 0) w = Math.floor(n);
    } catch {}
  }
  return Math.min(w, 500);
}

try {
 const field=memoryField();
 if(field)process.stdout.write(ansi([null,field],await readWidth())+'\n');
}catch{}
