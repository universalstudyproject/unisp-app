import '@/styles/globals.css'
import { AdminPanelProvider } from '@/context/AdminPanelContext'

export default function App({ Component, pageProps }) {
  // Rende disponibile il Pannello Admin sopra qualsiasi pagina
  return (
    <AdminPanelProvider>
      <Component {...pageProps} />
    </AdminPanelProvider>
  )
}
