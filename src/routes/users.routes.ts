import { verify } from 'crypto'
import express from 'express'
import { access } from 'fs'
import {
  changePasswordController,
  emaiVerifyController,
  forgotPasswordController,
  getMeController,
  loginController,
  logoutController,
  refreshTokenController,
  registerController,
  resendEmailVerifyController,
  resetPasswordController,
  updateMeController,
  verifyForgotPasswordController
} from '~/controllers/users.controllers'
import { filterMiddleware } from '~/middlewares/common.middlewares'
import {
  accessTokenValidator,
  changPasswordValidator,
  emailVerifyTokenValidator,
  forgotPasswordTokenValidator,
  forgotPasswordValidator,
  loginValidator,
  refreshTokenValidator,
  registerValidator,
  resetPasswordValidator,
  updateMeValidator
} from '~/middlewares/users.middlewars'
import { UpdateMeReqBody } from '~/models/request/User.requests'
import { wrapAsync } from '~/utils/handler'
const usersRoutes = express.Router()

// //
// usersRoutes.get('/', (req, res) => {
//   res.send(` lấy ra danh sách users`)
// })

// usersRoutes.use(
//   (req, res, next) => {
//     console.log(`time: ` + Date.now())
//     // next()
//     return res.status(400).json({
//       data: {
//         message: 'Tệ'
//       }
//     })
//     console.log('ahihi');//vẫn chạy nếu không có return
//   },
//   (req, res, next) => {
//     console.log(`time: ` + Date.now())
//     next()
//   }
// )

// usersRoutes.get('/get-me', (req, res) => {
//   res.json({
//     data: {
//       name: 'Hòa',
//       yob: 2006
//     }
//   })
// })

/*
    path: /users/login
    method: POST
    headers (gửi những thứ người khác gửi cho mình)
    | body(message,..) (cái gì bảo mật thì gửi qua body nhee)
    | params (gửi j cx được nằm trên đường dẫn)
    | query (gửi j cx được nằm trên đường dẫn)

    body:{
        email: string,
        password: string
    }
    loginValidator: kiểm tra tính hợp lệ của email, password
    loginController: kiểm tra database(services, đóng gói kiện hàng)
*/

usersRoutes.post('/login', loginValidator, wrapAsync(loginController))

/*register: dang ki tai khoan
    path: useers/register
    method: post
    body:{
        email: string,
        password: string,
        confirm_password: string,
        name: string,
        date_of_birth: ISO8601,
    }
*/
usersRoutes.post(
  '/register',
  registerValidator, //
  wrapAsync(registerController)
)

/*
    logout
    path: /users/logout
    method: post
    headers{
        Authorization: 'Bearer acess_token ' => định danh => vì nó định danh nên nó phải được nằm ở headers
    }
    body: {
        refresh_token: string => tạo ra acess_token 
    }
    => vậy bản chất là chính em cầm mã màu trắng để xin hệ thống check và xin xóa mã đen ra khỏi danh sách để logout
    => nếu như mình không xóa mã đen và trắng trên hệ thống thì hacker sẽ vẫn tiếp tục đăng nhập được
*/
usersRoutes.post(
  '/logout',
  accessTokenValidator, //
  refreshTokenValidator,
  wrapAsync(logoutController)
)

/*verify-email
khi người dùng nhấn vào link trong email sẽ lập tưc gửi token len route này
mình sẽ verify token thông qua link này và verify người dùng
path: /users/verify-email/?email_verify_token=string
method: GET
không cần gửi lên header vì chưa đăng nhập vẫn có thể verify-email
*/
usersRoutes.get(
  '/verify-email/', //
  emailVerifyTokenValidator,
  wrapAsync(emaiVerifyController)
) //phần sau vẫn còn nhưng do query string nên không đc ghi

/*
    resend email verify token
    des: khi người dùng k nhận dược email verify token thì có thể gửi lại
    path: /users/resend-verify-email
    method: POST
    headers: {
        Authorization: 'Bearer acess_token'
    }
*/
usersRoutes.post(
  '/resend-verify-email', //
  accessTokenValidator,
  wrapAsync(resendEmailVerifyController)
)

/*
    forgot password
    des: khi người dùng quên mật khảu có thể gửi yêu cầu đặt lại mk, tạo link gửi vào email
    path: /users/forgot password
    method: post
    body: {
    email: string
    }
*/
usersRoutes.post('/forgot-password', forgotPasswordValidator, wrapAsync(forgotPasswordController))
// middlewares : nằm ở giữa quá trình xử lý request nên nó có next, k có next là k xử lý tiếp đươc
// controller : nó nằm cuối vì vậy k có next
// 2 cái đều là handler

/*verify-forgot-password
des: người dùng bấm vào link trong mail là gửi forgot-password-token cho FE
fe Sẽ gửi lại forgot-password-token về backend để kiểm tra verify
trước khi hiển thị giao diện nhập mật khẩu mới
path: /users/verify-forgot-password
method: POST
body:{
  forgot-password-token: string
}
*/
usersRoutes.post('/verify-forgot-password', forgotPasswordTokenValidator, wrapAsync(verifyForgotPasswordController))

/*reset_password
des: người dùng nhập mật khảu và gưi về backend để cập nhật
path: /users/reser-password
method: POST
body:{
  forgot_password_token: string,
  password: string,
  confirm_password: string
}
*/
usersRoutes.post(
  '/reset-password', //
  forgotPasswordTokenValidator,
  resetPasswordValidator,
  wrapAsync(resetPasswordController)
)
/*getMe
  des: lấy thông tin của chính người dùng đang đăng nhập
  gath: /user/me
  mehtod: post
  headers: {
    Authorization: 'Bearer acess_token'(cung cấp acess_token để biết mình là ai)
  }
*/
usersRoutes.post(
  '/me',
  accessTokenValidator, // verify access_token làm r
  wrapAsync(getMeController)
)

/*
des: update profile của user
path: '/me'
method: patch
Header: {Authorization: Bearer <access_token>}
body: {
  name?: string
  date_of_birth?: Date
  bio?: string // optional
  location?: string // optional
  website?: string // optional
  username?: string // optional
  avatar?: string // optional
  cover_photo?: string // optional}
*/

usersRoutes.patch(
  '/me',
  accessTokenValidator,
  updateMeValidator,
  filterMiddleware<UpdateMeReqBody>([
    'bio',
    'username',
    'avatar',
    'cover_photo',
    'location',
    'name',
    'username',
    'website'
  ]),
  wrapAsync(updateMeController)
)

/*
  người dùng đang đăng nhập và muốn đổi mật khẩu
  path: /change-passoword
  method: PUT
  headers:{
    Authorization: "Bearer acess_token"
  }
  body: {
    old_password: string,
    password: string,
    confirm_password: string,
  }
*/
usersRoutes.put('/changePassword', accessTokenValidator, changPasswordValidator, wrapAsync(changePasswordController))

/*RefreshToken
des: khi acess_token hết hạn thì mình phải gửi lên mã refresh_token để 
xin lại một mã acess_token khác
path: "/refresh-token"
method: POST
body: {
  refresh_token: string
}
*/
usersRoutes.post(
  '/refresh-token', //
  refreshTokenValidator,
  wrapAsync(refreshTokenController)
)

export default usersRoutes
