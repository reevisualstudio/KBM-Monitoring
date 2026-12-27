// ganti password akun lain (Owner dan Admin)
import {tanya,beritahu} from './konfirmasi';
import {tunggu} from './loading-layar';
import {api} from './akun';
export async function gantiSandi(o){
  const password=await tanya('Password baru untuk '+o.full_name+' (minimal 8 karakter)',{isi:'',ya:'Simpan'});
  if(!password) return;
  await tunggu('Mengganti password…',async()=>{
    try{await api({aksi:'password',id:o.id,password}); beritahu('Password diganti. '+o.full_name+' bisa masuk dengan username '+o.username+'.')}catch(e){beritahu(e.message)}
  });
}
