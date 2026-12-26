import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import { mount } from 'svelte'
import './app.css'
import App from './ui/App.svelte'

mount(App, { target: document.getElementById('app')! })
