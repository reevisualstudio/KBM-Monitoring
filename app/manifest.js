export default function manifest(){
  return {name:'KBM Monitoring',short_name:'KBM',description:'Monitoring kegiatan belajar mengajar',
    start_url:'/',display:'standalone',background_color:'#ffffff',theme_color:'#ffffff',
    icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png'},{src:'/icon-512.png',sizes:'512x512',type:'image/png'},
      {src:'/icon-maskable.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]};
}
