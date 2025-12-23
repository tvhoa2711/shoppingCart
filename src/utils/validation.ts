import { EntityError } from './../models/Errors';
// một hàm nhận vào checkSchema
//chạy checkSchema
//tự khui lỗi
//tự response lỗi lun

import { error } from 'console'
import { NextFunction, Request, Response } from 'express'
import { checkSchema, ValidationChain, validationResult } from 'express-validator'
import { RunnableValidationChains } from 'express-validator/lib/middlewares/schema'
import HTTP_STATUS from '~/constants/httpStatus'
import { ErrorWithStatus } from '~/models/Errors'

//giúp giảm tải công việc ở controller
//hàm nhận vào validation(kq của checkSchema), sau đó trả ra middleware
//middleware: check validation, khưi lỗi, res lỗi
export const validate = (validation: RunnableValidationChains<ValidationChain>) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    // nhớ là import từ express 
    // check lỗi bằng validation
    await validation.run(req) //kiểm tra validation và lưu lỗi vào req
    //khưa lỗi
    const error = validationResult(req) // lấy lỗi từ req ra
    // if else
    if (error.isEmpty()) {
      //nếu k có lỗi thì next
      return next()
    }
    // nếu có lỗi thì response lỗi
    // const errorObject = error.mapped()
    // return res.status(422).json({
    //   message: 'Validation failed',
    //   error: errorObject
    // })
    const errorObject = error.mapped()
    const entityError = new EntityError({ errors: {}})
    // errorObject xử lý riêng
    for (const key in errorObject) {
      const { msg } = errorObject[key]
      if(
        msg instanceof ErrorWithStatus && //
        msg.status !== HTTP_STATUS.UNPROCESSABLE_ENTITY
      ){
        return next(msg) //những lỗi đặc biệt thì next trước 
      }

      entityError.errors[key] = msg
    }
    return next(entityError);// những lỗi không đặc biệt thì gom lại next cùng 1 lúc
  }
}
/*
  422: lỗi bình thường 70%
  300 - 499: lỗi đặc biệt
    => tạo từ ErrorWithStatus
  500: lỗi mà hệ thống cx không biết
*/ 
