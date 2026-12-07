const cdn='https://cotton4u.vn/files/';
const p=(id:number,name:string,price:number,date:string,a:string,b:string,category:string,ext='webp')=>({id,name,price,category,images:[a,b].map(s=>cdn+'product/thumab/400/'+date+'/'+s+'.'+ext),colors:['#332e2c','#e5d9c6','#9e283a']});
export const products=[p(1,'Áo Tweed Scarlet Aura',2790000,'2026/11/16','42751e7a82d03119ded2fd350984e3fb','2de7af2cd42a1f38da18a08f7346261a','Nữ'),p(2,'Áo sơ mi Tuytsi dáng ngắn',1190000,'2026/11/16','9f7b0a07441a425c6220b645633d75d0','8e0103d3ea1582b855b172922d289b3b','Nữ'),p(3,'Đầm xòe Tweed Aura',2750000,'2026/11/10','bf6d12af504b25cf8a86e03f7d0aa727','53997bccdc26aea2cc6efef714e70123','Nữ'),p(4,'Áo sơ mi Elegant Attire',1390000,'2026/11/10','fa942401246bd319a258c9ec212d5154','cb3ad5759e66e3387cdb8435798172db','Nữ'),p(5,'Đầm xòe Denim tay hến',1990000,'2026/11/16','703abfef02dfd1aef52bc0b16fd77dfb','1beeff09b7a31ce83360e3453f0f5766','Nữ'),p(6,'Quần Tây suông Navy',1390000,'2026/11/16','251f76cc241e0612c7f006c9fe648992','c62980fe5530e89a84f48b2921dba9a9','Nữ')];
products.push(
 p(11,'Áo khoác Urban Empress',2690000,'2026/11/30','c9edbf2ecba947456629a78aab453c49','228859eb3f3f60fc9b9939d7eca54a50','Nữ'),
 p(12,'Áo công sở nâu Choco',1090000,'2026/11/16','70843cd7cea0b60d37fd47439d393890','03152d4b620e2eeeabef4b3cb7324bf4','Nữ'),
 p(13,'Chân váy midi xếp ly xòe',1090000,'2026/11/10','d536cb8b4a0639381cee3634da75b3e2','03c73d3232afae1c45aecd435fd87400','Nữ'),
 p(14,'Áo sơ mi lụa Beyond',1090000,'2026/11/16','d234bccea1f8c54e2311bf4b7545095d','bd18f63568d976c692ea7eb08249422f','Nữ')
);
products[0].images.push('https://pubcdn.ivymoda.com/files/product/thumab/400/2026/11/16/fe2669c9c9ab73a4db70c6f8614629ac.webp');
