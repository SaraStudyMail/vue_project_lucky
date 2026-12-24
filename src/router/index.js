import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path : '/', name : 'home', component : HomeView },
    { path : '/users/:id', name : 'user', component: ()=> import('../views/UserView.vue')},
    { path : '/:pathMatch(.*)*', component: () => import('../views/NotFoundView.vue')},
    { path : '/about', name : 'about', component: ()=> import('../views/AboutView.vue')},
    { path : '/contact', name : 'contact', component: ()=> import('../views/ContactView.vue')},

    { path : '/login', name : 'login', component: ()=> import('../views/LoginView.vue')},
    { path : '/register', name : 'register', component: ()=> import('../views/RegisterView.vue')},
  ],
})

export default router
