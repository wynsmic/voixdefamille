import {Express} from 'express'
import callRouter from './calls'
import {hb} from './hb'

export const registerRoutes  = (app: Express)=>{
    app.use(callRouter)
    app.use(hb)
}