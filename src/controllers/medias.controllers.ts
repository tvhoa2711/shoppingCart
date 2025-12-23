import { error } from 'console'
import { NextFunction, Request, Response } from 'express'
import formidable from 'formidable'
import HTTP_STATUS from '~/constants/httpStatus'
import { USERS_MESSAGES } from '~/constants/messages'
import path from 'path'

export const updloadSingleImageController = async (req: Request, res: Response, next: NextFunction) => {
  //tạo form để hứng giá trị từ FE gửi lên thông qua <form?
  const form = formidable({
    uploadDir: path.resolve('uploads'),
    maxFiles: 1,
    keepExtensions: true,
    maxFileSize: 300 * 1024 // khoảng 300kb, nếu nhân thêm 1024 nữa là thêm mb
  })
  //
  form.parse(req, (err, fields, files) => {
    if (err) {
      throw err
    } else {
      return res.status(HTTP_STATUS.OK).json({
        message: USERS_MESSAGES.UPLOAD_IMAGE_SUCESS,
        fields,
        files
      })
    }
  })
}
