import './style.css'
import { phoneScreen } from './phone.js'
import { startGame } from './main.js'

if (location.hash.startsWith('#pad=')) phoneScreen()
else startGame()
