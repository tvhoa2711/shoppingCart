import { Jwt } from './../../node_modules/@types/jsonwebtoken/index.d'
import jwt from 'jsonwebtoken'
import dotenv from 'dotenv'
import { error } from 'console'
import { resolve } from 'path'
import { reject } from 'lodash'
import { TokenPayload } from '~/models/request/User.requests'
dotenv.config()
//tạo ra hàm ký token

export const signToken = ({
  payload, //
  privateKey,
  options = { algorithm: 'HS256' }
}: {
  payload: any
  privateKey: string
  options?: jwt.SignOptions
}) => {
  // buộc phải có return
  return new Promise<string>((resolve, reject) => {
    jwt.sign(payload, privateKey, options, function (err, token) {
      if (err) throw reject(err)
      return resolve(token as string)
    })
  })
}

// tạo ra hàm kiểm tra lại token để logout
export const verifyToken = ({
  token, //
  privateKey
}: {
  token: string
  privateKey: string
}) => {
  return new Promise<TokenPayload>((resolve, reject) => {
    jwt.verify(token, privateKey, (error, decoded) => {
      if (error) throw reject(error)
      resolve(decoded as TokenPayload)
    })
  })
}
