import { error } from 'console';
// hàm nhận vào RequestHandler: (req, res, next) = {}
// và biến biến nó thành 1 requestHandler khác

import { NextFunction, Request, RequestHandler, Response } from "express"

// có cấu trúc try catch next
export const wrapAsync = <P, T>(func: RequestHandler<P, any, any, T>) => {
    return async (req: Request<P, any, any, T>, res: Response, next: NextFunction) => {
        try{
            await func(req, res, next)
        }catch(error){
            next(error)
        }
    }
}
// dùng generic để định nghĩa và tái sử dụng khi truyền vào một cái gì đó nó khác với yêu cầu điển hình 
// giá trị thứ 4 của req
// nên dùng cái này để đưa nó vào cho nó thống nhất