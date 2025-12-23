import { forgotPasswordValidator } from './../middlewares/users.middlewars'
import { verify } from 'crypto'
import { NextFunction, Request, Response } from 'express'
import {
  changePasswordReqBody,
  EmailVerifyReqQuery,
  ForgotPasswordReqBody,
  LoginReqBody,
  LogoutReqBody,
  RefreshTokenReqBody,
  RegisterReqBody,
  ResetPasswordReqBody,
  TokenPayload,
  UpdateMeReqBody,
  verifyForgotPasswordReqBody
} from '~/models/request/User.requests'
import usersServices from '~/services/users.services'
import { ParamsDictionary } from 'express-serve-static-core'
import { Result } from 'express-validator'
import HTTP_STATUS from '~/constants/httpStatus'
import { ErrorWithStatus } from '~/models/Errors'
import { USERS_MESSAGES } from '~/constants/messages'
import { UserVerifyStatus } from '~/constants/enums'
import { result } from 'lodash'
import { ppid } from 'process'
export const loginController = async (
  req: Request<ParamsDictionary, any, LoginReqBody>, //
  res: Response
) => {
  // dữ liệu được gửi lên cho mình thông qua body gồm email và password
  const result = await usersServices.login(req.body)

  return res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.LOGIN_SUCCESS,
    result
  })
}

export const registerController = async (
  req: Request<ParamsDictionary, any, RegisterReqBody>, //
  res: Response
) => {
  // dữ liệu mà vào được đến tầng này thì nghĩa là nó đã đủ và sạch rồi
  // => kiểm tra tính(logic - liên quan đến database) đúng của dữ liệu
  // kiểm tra email đã có người dùng chưa
  // tạo user mới và lưu trữ
  // => những công việc kiểm tra tính logic và liên quan đến database => controller
  // => những công việc kiểm tra tính logic và không liên quan đến database => middleware
  // const error = validationResult(req)
  // if (!error.isEmpty()) {
  //   return res.status(400).json({
  //     message: 'Validation failed',
  //     errors: error.array()
  //   })
  // }
  //ở đây data xem như đã được kiểm tra valid
  //mình chỉ xài theo mục đích thôi
  const { name, email, confirm_password, password, date_of_birth } = req.body
  //kiểm tra xem password và confirm_password có giống nhau không ?
  // kiểm tra email có tồn tại không?
  let isEmailExisted = await usersServices.checkEmailExist(req.body.email)
  if (isEmailExisted) {
    throw new ErrorWithStatus({
      status: HTTP_STATUS.UNPROCESSABLE_ENTITY, //422
      message: USERS_MESSAGES.EMAIL_ALREADY_EXISTS
    })
  }

  //tạo user và lưu vào database  (ra lệnh database tạo user từ các thông
  // tin trên) | call service tạo user
  const result = await usersServices.register(req.body)
  return res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.REGISTER_SUCESS,
    result
  })
}

export const logoutController = async (
  req: Request<ParamsDictionary, any, LogoutReqBody>, //
  res: Response
) => {
  // đến đây thì dữ liệu đã sạch và ac và rf đã đc decode
  // mình sẽ so sánh 2 user_id trong pay load của ac và rf
  const { user_id: user_id_ac } = req.decoded_authorization as TokenPayload
  const { user_id: user_id_rf } = req.decoded_refresh_token as TokenPayload

  if (user_id_ac !== user_id_rf) {
    throw new ErrorWithStatus({
      status: HTTP_STATUS.UNAUTHORIZED, //401
      message: USERS_MESSAGES.REFRESH_TOKEN_IS_INVALID
    })
  }
  // kiểm tra(tìm) xem rf còn tồn tại trong database hay không?
  await usersServices.checkRefreshToken({
    user_id: user_id_rf,
    refresh_token: req.body.refresh_token
  })
  // nếu còn thì tiến hành xóa
  await usersServices.logout(req.body.refresh_token)
  // thông báo thành công
  return res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.LOGOUT_SUCESS
  })
  //   console.log(req.decoded_authorization)
  // res.json({
  //   message:'logout sucess'
  // })
}

export const emaiVerifyController = async (
  req: Request<ParamsDictionary, any, any, EmailVerifyReqQuery>, //vị trí thứ 4
  res: Response
) => {
  const { email_verify_token } = req.query
  const { user_id } = req.decoded_email_verify_token as TokenPayload

  // kiểm tra xem user_id này còn sở hữu mã email_verify_token này không
  await usersServices.checkEmailVerifyToken({ user_id, email_verify_token })
  // nếu còn thì mình đôi trnagj thái verify của account
  await usersServices.verifyEmail(user_id)
  // nếu oke thì sao
  return res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.EMAIL_VERIFY_SUCCESS
  })
}
export const resendEmailVerifyController = async (
  req: Request, //
  res: Response
) => {
  const { user_id } = req.decoded_authorization as TokenPayload
  const verifyStatus = await usersServices.getUserVerifyStatus(user_id)
  // nếu mà trạng thái hiện tại là verify thì xin làm gì
  if (verifyStatus == UserVerifyStatus.Verified) {
    return res.status(HTTP_STATUS.OK).json({
      message: USERS_MESSAGES.EMAIL_ALREADY_VERIFIED_BEFORE
    })
  }
  // nếu mà trạng thái bị banned
  if (verifyStatus == UserVerifyStatus.Banned) {
    return res.status(HTTP_STATUS.OK).json({
      message: USERS_MESSAGES.EMAIL_HAS_BEEN_BANNED
    })
  }
  // NẾU CHƯA VERIFY
  if (verifyStatus == UserVerifyStatus.Unverified) {
    await usersServices.resendEmailVerifyToken(user_id)
    return res.status(HTTP_STATUS.OK).json({
      message: USERS_MESSAGES.CHECK_YOUR_EMAIL
    })
  }
}
export const forgotPasswordController = async (
  req: Request<ParamsDictionary, any, ForgotPasswordReqBody>, //
  res: Response
) => {
  const { email } = req.body
  // kiểm tra xem email có tồn tại không
  const isExisted = await usersServices.checkEmailExist(email)
  if (!isExisted) {
    throw new ErrorWithStatus({
      status: HTTP_STATUS.UNAUTHORIZED, //401
      message: USERS_MESSAGES.USER_NOT_FOUND
    })
  }
  // NẾU CÓ TỒN TẠI THÌ TẠO LINK RESET PASS VÀ GỬI VÀO MAIL
  await usersServices.forgotPassword(email)
  return res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.CHECK_YOUR_EMAIL
  })
}
export const verifyForgotPasswordController = async (
  req: Request<ParamsDictionary, any, verifyForgotPasswordReqBody>, //
  res: Response
) => {
  // mình sẽ kiểm tra xem forgot_password_token còn thuộc quyền sở hữu của user_id hay không
  const { forgot_password_token } = req.body
  const { user_id } = req.decoded_forgot_password_token as TokenPayload
  await usersServices.checkForgotPasswordToken({
    user_id,
    forgot_password_token
  })
  // nếu có thì nghĩa là forgot_password_token đẫ verify
  return res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.VERIFY_FORGOT_PASSWORD_TOKEN_SUCCESS
  })
}
export const resetPasswordController = async (
  req: Request<ParamsDictionary, any, ResetPasswordReqBody>, //
  res: Response
) => {
  // vì người dùng có gửi forgot_password_token nên mình cần kiểm tra xem nó có hợp lệ không với user_id không
  const { forgot_password_token, password } = req.body
  const { user_id } = req.decoded_forgot_password_token as TokenPayload
  await usersServices.checkForgotPasswordToken({
    user_id,
    forgot_password_token
  })
  // nếu có thì mình tiền hành đỏi mật khẩu
  await usersServices.resetPassword({
    user_id,
    password
  })

  return res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.RESET_PASSWORD_SUCCESS
  })
}
export const getMeController = async (
  req: Request<ParamsDictionary, any, ResetPasswordReqBody>, //
  res: Response
) => {
  // kiểm tra xem user_id này còn không, nếu có thì hiển thị thông tin
  const { user_id } = req.decoded_authorization as TokenPayload
  const userInfor = await usersServices.getMe(user_id)
  return res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.GET_ME_SUCCESS,
    result: userInfor
  })
}
export const updateMeController = async (
  req: Request<ParamsDictionary, any, UpdateMeReqBody>,
  res: Response
) => {
  //kiểm tra xem user_id đã verify chưa, nếu có thì mới cho update profile
  const { user_id } = req.decoded_authorization as TokenPayload;
  //user_id để biết phải cập nhật ai
  const verify = await usersServices.getUserVerifyStatus(user_id);
  //kiểm tra user đã verify email chưa, nếu chưa thì không cho cập nhật
  if (verify != UserVerifyStatus.Verified) {
    throw new ErrorWithStatus({
      status: HTTP_STATUS.UNPROCESSABLE_ENTITY, //422
      message: USERS_MESSAGES.USER_NOT_VERIFIED
    })
  }
  await usersServices.updateMe({user_id, payload: req.body})
    return res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.UPDATE_PROFILE_SUCCESS
  })
}
export const changePasswordController = async (
  req: Request<ParamsDictionary, any, changePasswordReqBody>,
  res: Response
) => {
  //lấy user_id để bt phải update cho ai
  const { user_id } = req.decoded_authorization as TokenPayload
  const { old_password, password} = req.body
  // tiến hành update cho user_id này
  await usersServices.changePassword({
    user_id,
    old_password,
    password
  })
  return res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.CHANGE_PASSWORD_SUCESS
  })
}
export const refreshTokenController = async (
  req: Request<ParamsDictionary, any, RefreshTokenReqBody>,
  res: Response,
) => {
  // mình cần kiểm tra xem refresh_token người dùng đưa còn trên database không?
  const {user_id} = req.decoded_refresh_token as TokenPayload
  const { refresh_token} = req.body
  await usersServices.checkRefreshToken({user_id, refresh_token})
  // hàm này nhận vào user_id và refresh_token tiến hành tạo access và refresh_toke mới
  // gửi cho người dùng để duy trì đăng nhập
  const result = usersServices.refreshToken({ user_id, refresh_token })
  return res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.REFRESH_TOKEN_SUCCESS
  })
}