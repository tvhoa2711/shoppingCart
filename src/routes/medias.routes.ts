import { wrapAsync } from './../utils/handler';
import express from 'express'
import { updloadSingleImageController } from '~/controllers/medias.controllers'
const mediasRouter = express.Router()

/*
    update-image(single)
    path: /medias/update-image
    method: post
*/
mediasRouter.post(
  '/upload-image', //
  wrapAsync(updloadSingleImageController)
)

export default mediasRouter