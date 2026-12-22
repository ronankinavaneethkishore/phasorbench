'use strict';
// Bundle only first-party local scripts and styles. No build-time dependencies.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative),'utf8');
const html = read('index.html')
  .replace('<link rel="stylesheet" href="src/style.css">', () => '<style>\n'+read('src/style.css')+'</style>')
  .replace(/<script src="(src\/[a-z]+\.js)"><\/script>/g, (_,name) =>
    '<script>\n'+read(name)+'</script>');
if ((html.match(/<script>/g)||[]).length!==4 || html.includes('src="src/'))
  throw Error('Bundle incomplete. Check index.html references.');
const target = path.join(root,'dist');
fs.mkdirSync(target,{recursive:true});
fs.writeFileSync(path.join(target,'PhasorBench.html'),html);
console.log('Created dist/PhasorBench.html');
