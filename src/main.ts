import './styles.css'
import { AppController } from './ui/controller'

const app = document.querySelector<HTMLElement>('#app')
if (!app) throw new Error('Не найден корневой элемент приложения.')

new AppController(app)
