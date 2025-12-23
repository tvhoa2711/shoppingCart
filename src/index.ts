import express from 'express' //import express vào dự án
import userRouter from './routes/users.routes'
import databaseServices from './services/database.services'
import { log } from 'console'
import { defaultErrorHandler } from './middlewares/error.middlewares'
import mediasRouter from './routes/medias.routes'
const app = express() //dùng express tạo 1 server
const port = 3000 //server sẽ chạy trên cổng port 3000
// app.get('/', (req, res) => {
//   res.send('hello')
// })
//tạo ra instance

databaseServices.connect()
app.use(express.json())
app.use('/users', userRouter)
app.use('/medias', mediasRouter) //route handler
// hệ thông error handler tổng
app.use(defaultErrorHandler)
// cho server mở cổng
app.listen(port, () => {
  console.log(`Server is running on port: http://localhost:${port}`)
})


