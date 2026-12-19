import { BrowserRouter } from 'react-router-dom'
import App, { type AppProps } from './App'

export default function BrowserApp(props: AppProps) {
  return <BrowserRouter><App {...props} /></BrowserRouter>
}
