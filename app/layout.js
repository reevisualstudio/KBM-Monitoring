import './globals.css';
import Konfirmasi from './konfirmasi';
import LoadingLayar from './loading-layar';
export const metadata={title:'KBM Monitoring',appleWebApp:{capable:true,title:'KBM'}};
export const viewport={width:'device-width',initialScale:1,themeColor:'#ffffff'};
export default function L({children}){return <html lang="id"><head><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin=""/><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"/></head><body>{children}<LoadingLayar/><Konfirmasi/></body></html>}
