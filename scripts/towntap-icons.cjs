// Render the same TownTap mark at native resolutions for Expo, Android and the web.
const sharp = require('../appwrite/functions/marketplace-api/node_modules/sharp');
const out = 'assets/images/';
function mark(size, scale, backdrop, mono=false) {
  const logo = `<path fill-rule="evenodd" fill="#fff" d="M512 141C328 141 187 276 187 452C187 611 323 742 474 875Q512 909 550 875C701 742 837 611 837 452C837 276 696 141 512 141Z
    M384 314Q359 314 346 341L299 441Q292 459 305 483Q332 530 387 508Q411 498 428 475Q458 520 512 520Q566 520 596 475Q613 498 637 508Q692 530 719 483Q732 459 725 441L678 341Q665 314 640 314Z
    M454 554L454 660Q454 714 512 714Q570 714 570 660L570 554Q512 584 454 554Z"/>
    ${mono?'':`<path fill="#3425BA" d="M384 314Q359 314 346 341L299 441Q292 459 305 483Q332 530 387 508Q411 498 428 475Q458 520 512 520Q566 520 596 475Q613 498 637 508Q692 530 719 483Q732 459 725 441L678 341Q665 314 640 314Z"/>
    <path fill="#4432DC" d="M454 554L454 660Q454 714 512 714Q570 714 570 660L570 554Q512 584 454 554Z"/>
    <path fill="#FF684A" d="M454 314H570L596 475Q566 520 512 520Q458 520 428 475Z"/>`}`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
    <defs><linearGradient id="b" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="#276CFA"/><stop offset=".55" stop-color="#4637E8"/><stop offset="1" stop-color="#2B1BA8"/></linearGradient></defs>
    ${backdrop?'<rect width="1024" height="1024" fill="url(#b)"/>':''}
    <g transform="translate(512 512) scale(${scale}) translate(-512 -512)">${logo}</g></svg>`);
}
(async()=>{
 for(const [name,size,scale,back,mono] of [
   ['town-icon',1024,0.96,true], ['town-adaptive',1024,0.77,false],
   ['town-themed',1024,0.77,false,true], ['town-splash',768,1.12,false], ['favicon',128,1.03,true]
 ]){
   let img=sharp(mark(size,scale,back,mono));
   if(back) img=img.removeAlpha();
   await img.png().toFile(out+name+'.png');
 }
})();
