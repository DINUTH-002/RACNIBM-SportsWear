import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import AdminApp from './AdminApp.tsx';
import './index.css';

// The admin portal lives on its own URL (/admin) and is not linked from the public site.
const isAdminRoute = /^\/admin\/?$/i.test(window.location.pathname);

createRoot(document.getElementById('root')!).render(isAdminRoute ? <AdminApp /> : <App />);
