import { JwtPayload } from 'jsonwebtoken'
import { register } from 'module'
import databaseServices from './database.services'
import User from '~/models/User.schema'
import { LoginReqBody, RegisterReqBody, UpdateMeReqBody } from '~/models/request/User.requests'
import { hashPassword } from '~/utils/crypto'
import { signToken } from '~/utils/jwt'
import { StringValue } from 'ms'
import { TokenType, UserVerifyStatus } from '~/constants/enums'
import { ErrorWithStatus } from '~/models/Errors'
import HTTP_STATUS from '~/constants/httpStatus'
import { USERS_MESSAGES } from '~/constants/messages'
import RefreshToken from '~/models/RefreshToken.schema'
import { ObjectId } from 'mongodb'
import { verify } from 'crypto'
import { has, update } from 'lodash'
import { log } from 'console'
import { PassThrough } from 'stream'
class UsersServices {
  private signAccessToken(user_id: string) {
    return signToken({
      privateKey: process.env.JWT_SECRET_ACCESS_TOKEN as string,
      payload: { user_id, token_type: TokenType.AcessToken },
      options: { expiresIn: process.env.ACESS_TOKEN_EXPIRE_IN as StringValue }
    })
  }

  private signRefreshToken(user_id: string) {
    return signToken({
      privateKey: process.env.JWT_SECRET_REFRESH_TOKEN as string,
      payload: { user_id, token_type: TokenType.RefreshToken },
      options: { expiresIn: process.env.REFRESH_TOKEN_EXPIRE_IN as StringValue }
    })
  }

  private signEmailVerifyToken(user_id: string) {
    return signToken({
      privateKey: process.env.JWT_SECRET_EMAIL_VERIFY_TOKEN as string,
      payload: { user_id, token_type: TokenType.EmailVerificationToken },
      options: { expiresIn: process.env.EMAIL_VERIFY_TOKEN_EXPIRE_IN as StringValue }
    })
  }

  async register(payload: RegisterReqBody) {
    const user_id = new ObjectId()
    const email_verify_token = await this.signEmailVerifyToken(user_id.toString())
    const { email, password } = payload
    //tạo user và lưu vào data base
    const result = await databaseServices.users.insertOne(
      new User({
        ...payload,
        username: `user${user_id.toString()}`, // thêm prop này để username không bị trùng
        _id: user_id,
        date_of_birth: new Date(payload.date_of_birth), // ghi đè lại date_of_birth
        password: hashPassword(payload.password),
        // mã hóa trước khi đẩy lên
        email_verify_token
      })
    )
    //trả ra kết quả việc thêm (id object vừa thêm)
    // ký ac và rf, lấy user_id của user vừa tạo để làm token
    // ký
    const [access_token, refresh_token] = await Promise.all([
      this.signAccessToken(user_id.toString()),
      this.signRefreshToken(user_id.toString())
    ])
    // thiếu hành động lưu mã rf vào database để tạo 1 danh sách token
    await databaseServices.refreshTokens.insertOne(
      new RefreshToken({
        user_id,
        token: refresh_token
      })
    )
    //hàm gửi mail
    console.log(`http://localhost:3000/users/verify-email/?email_verify_token=${email_verify_token}`)
    //
    return {
      access_token,
      refresh_token
    }
  }

  async checkEmailExist(email: String): Promise<Boolean> {
    const user = await databaseServices.users.findOne({ email })
    return Boolean(user)
  }

  async login(payload: LoginReqBody) {
    // tìm user sỡ hữu 2 thông tin email và password
    const user = await databaseServices.users.findOne({
      ...payload, //
      password: hashPassword(payload.password)
    })
    // nếu không tìm được
    if (!user) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.UNPROCESSABLE_ENTITY, //422
        message: USERS_MESSAGES.EMAIL_OR_PASSWORD_IS_INCORRECT
      })
    }
    // nếu có user thì tạo ac và rf từ id của user tìm được
    const user_id = user._id.toString()
    const [access_token, refresh_token] = await Promise.all([
      this.signAccessToken(user_id),
      this.signRefreshToken(user_id)
    ])
    // thiếu hành động lưu mã rf vào database
    await databaseServices.refreshTokens.insertOne(
      new RefreshToken({
        user_id: new ObjectId(user_id),
        token: refresh_token
      })
    )
    return {
      access_token,
      refresh_token
    }
  }

  async checkRefreshToken({
    user_id, //
    refresh_token
  }: {
    user_id: string
    refresh_token: string
  }) {
    // tìm rg dựa vào 2 thông tin
    const refreshToken = await databaseServices.refreshTokens.findOne({
      user_id: new ObjectId(user_id),
      token: refresh_token
    })
    // nếu không có thì
    if (!refreshToken) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.UNAUTHORIZED, //401
        message: USERS_MESSAGES.REFRESH_TOKEN_IS_INVALID
      })
    }
    // còn nếu có thì thôi
    return true
  }
  async logout(refresh_token: string) {
    // xóa rf dựa vào token
    await databaseServices.refreshTokens.deleteOne({ token: refresh_token })
    return true
  }

  async checkEmailVerifyToken({ user_id, email_verify_token }: { user_id: string; email_verify_token: string }) {
    // tìm user
    const user = await databaseServices.users.findOne({
      _id: new ObjectId(user_id),
      email_verify_token
    })
    // nếu không có nghĩa là mã này cũ rồi, hoặc user bị xóa r
    if (!user) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.UNPROCESSABLE_ENTITY, //422
        message: USERS_MESSAGES.EMAIL_VERIFY_TOKEN_IS_INVALID
      })
    }
    // NẾU CÓ THÌ SAO
    return true
  }
  // hàm đổi trạng thái verify của user
  async verifyEmail(user_id: string) {
    // cập nhật thông tin user đó
    databaseServices.users.updateOne(
      {
        _id: new ObjectId(user_id)
      },
      [
        {
          $set: {
            verify: UserVerifyStatus.Verified,
            email_verify_token: '',
            updated_at: '$$NOW'
            // đừng dùng new date()
          }
        }
      ]
    )
  }
  // lấy thông tin verify của user
  async getUserVerifyStatus(user_id: string) {
    const user = await databaseServices.users.findOne({ _id: new ObjectId(user_id) })
    if (!user) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.UNAUTHORIZED, //401,
        message: USERS_MESSAGES.USER_NOT_FOUND
      })
    }
    // NẾU CÓ USER thì RETURN
    return user.verify
  }

  // hàm resend email verify token
  async resendEmailVerifyToken(user_id: string) {
    const email_verify_token = await this.signEmailVerifyToken(user_id)
    // cập nhật
    await databaseServices.users.updateOne(
      {
        _id: new ObjectId(user_id)
      },
      [
        {
          $set: {
            email_verify_token,
            updated_at: '$$NOW'
            // TUYỆT ĐỐI KHÔNG DÙNG NEW DATE
          }
        }
      ]
    )
    // GỬI MAIL
    console.log(`http://localhost:3000/users/verify-email/?email_verify_token=${email_verify_token}`)
    return
  }
  private signForgotPasswordToken(user_id: string) {
    return signToken({
      privateKey: process.env.JWT_SECRET_FORGOT_PASSWORD_TOKEN as string,
      payload: { user_id, token_type: TokenType.EmailVerificationToken },
      options: { expiresIn: process.env.FORGOT_PASSWORD_TOKEN_EXPIRE_IN as StringValue }
    })
  }

  // hàm quên mk
  async forgotPassword(email: string) {
    // tìm user theo email
    const user = (await databaseServices.users.findOne({ email })) as User
    // lấy user_id
    const user_id = (user._id as ObjectId).toString()
    // tạo mã Password
    const forgot_password_token = await this.signForgotPasswordToken(user_id)
    // cập nhạt thêm forgot_password token cho user
    await databaseServices.users.updateOne(
      {
        _id: user._id //
      },
      [
        {
          $set: { forgot_password_token, updated_at: '$$NOW' }
        }
      ]
    )
    console.log(`http://localhost:8000/users/reset-password/?forgot_password_token=${forgot_password_token}`)
    // sửa thành 8000 đó là của front end nên k bị lộ bộ api 3000 của back-end
    return
  }

  async checkForgotPasswordToken({
    user_id, //
    forgot_password_token
  }: {
    user_id: string
    forgot_password_token: string
  }) {
    // với 2 thông tin trên mình tìm user sở hữu cả 2
    // nếu có nghĩa là mã token còn hiệu lực
    const user = await databaseServices.users.findOne({
      _id: new ObjectId(user_id),
      forgot_password_token
    })
    // nếu không có
    if (!user) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.UNPROCESSABLE_ENTITY, //422
        message: USERS_MESSAGES.FORGOT_PASSWORD_TOKEN_IS_INVALID
      })
    }
  }

  async resetPassword({ user_id, password }: { user_id: string; password: string }) {
    await databaseServices.users.updateOne(
      { _id: new ObjectId(user_id) }, //filter
      [
        {
          $set: {
            password: hashPassword(password),
            forgot_password_token: '', //xóa token đi
            updated_at: '##NOW' //đừng thiếu ed
          }
        }
      ]
    )
    // nếu xong thì thôi
  }

  async getMe(user_id: string) {
    const user = await databaseServices.users.findOne(
      { _id: new ObjectId(user_id) }, //
      {
        //select
        projection: {
          password: 0,
          email_verify_token: 0,
          forgot_password_token: 0
        }
      }
    )
    if (!user) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.UNPROCESSABLE_ENTITY, //422
        message: USERS_MESSAGES.USER_NOT_FOUND
      })
    }
    return user
  }
  async updateMe({ user_id, payload }: { user_id: string; payload: UpdateMeReqBody }) {
    const _payload = payload.date_of_birth //
      ? { ...payload, date_of_birth: new Date(payload.date_of_birth) }
      : payload
    // nếu người dùng muốn update username thì phải xem nó có bị trùng k
    if (payload.username) {
      //nếu có truyền username
      //tìm user có username này chưa,
      const user = await databaseServices.users.findOne({ username: payload.username })
      if (user) {
        //nếu có người dùng r thì báo lỗi
        throw new ErrorWithStatus({
          message: USERS_MESSAGES.USERNAME_ALREADY_EXISTS,
          status: HTTP_STATUS.UNPROCESSABLE_ENTITY ///422
        })
      }
    }
    //tiến hành cập nhật
    const userInfor = await databaseServices.users.findOneAndUpdate(
      { _id: new ObjectId(user_id) },
      [
        {
          $set: {
            ..._payload,
            updated_at: '$$NOW'
          }
        }
      ],
      {
        returnDocument: 'after', //trả về document sau khi update, nếu k thì nó trả về document cũ
        projection: {
          //chặn các property k cần thiết
          password: 0, /// 0: false (không hiện thị trường dữ liệu này)
          email_verify_token: 0,
          forgot_password_token: 0
        }
      }
    )
    return userInfor //đây là document sau khi update
  }
  async changePassword({
    user_id,
    old_password,
    password
  }: {
    user_id: string
    old_password: string
    password: string
  }) {
    // tìm user với user_id và old_password để xem có user không, trước khu update password mới
    const user = await databaseServices.users.findOne({
      _id: new ObjectId(user_id),
      password: hashPassword(old_password)
    })
    if (!user) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.UNPROCESSABLE_ENTITY, //422
        message: USERS_MESSAGES.USER_NOT_FOUND
      })
    }
    // nếu có thì đổi
    await databaseServices.users.updateOne(
      { _id: new ObjectId(user_id) }, //filter
      [
        {
          $set: {
            password: hashPassword(password),
            updated_at: '$$NOW'
          }
        }
      ]
    )
  }
  async refreshToken({ user_id, refresh_token }: { user_id: string; refresh_token: string }) {
    // xóa cũ
    await databaseServices.refreshTokens.deleteOne({
      token: refresh_token
    })
    //tạo mới
    const [new_access_token, new_refresh_token] = await Promise.all([
      this.signAccessToken(user_id),
      this.signRefreshToken(user_id)
    ])
    //vì một người đăng nhập ở nhiều nơi khác nhau, nên họ sẽ có rất nhiều document trong collection refreshTokens
    //ta không thể dùng user_id để tìm document cần update, mà phải dùng token, đọc trong RefreshToken.schema.ts
    //insert lại document mới
    await databaseServices.refreshTokens.insertOne(
      new RefreshToken({ user_id: new ObjectId(user_id), token: new_refresh_token })
    )
    return { access_token: new_access_token, refresh_token: new_refresh_token }
    //nếu như mình chỉ để new_access_token,.. thì nó chỉ đưa cho cái thuộc tính tên new_access_token
    // nên mình phải ghi đầy đủ access_token: new_access_token
  }
}
const usersServices = new UsersServices()

export default usersServices
