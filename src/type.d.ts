import { Request } from 'express'
import { TokenPayload } from './models/request/User.requests'
// này là định nghĩa và sửa lại của ts
declare module 'express' {
  interface Request {
    decoded_authorization?: TokenPayload
    decoded_refresh_token?: TokenPayload
    decoded_email_verify_token?: TokenPayload
    decoded_forgot_password_token?: TokenPayload
  }
}
