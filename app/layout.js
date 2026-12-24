import './globals.css';
import LoadingLayar from './loading-layar';
export const metadata={title:'KBM Monitoring'};
export const viewport={width:'device-width',initialScale:1};
export default function L({children}){return <html lang="id"><body>{children}<LoadingLayar/></body></html>}
