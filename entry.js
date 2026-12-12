import './style.css'
import { phoneScreen } from './phone.js'

if (location.hash.startsWith('#pad=')) phoneScreen()
else import('./main.js')
