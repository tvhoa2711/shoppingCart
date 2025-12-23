import { error } from 'console';
import HTTP_STATUS from '~/constants/httpStatus';
type  ErrorType = Record<
    string,
    {
        msg: string
        [key: string]: any
    }
>// Phương pháp record của ts

// Định nghĩa loại lỗi mới do mình tạo ra
export class ErrorWithStatus{
    status: number
    message: string
    constructor({status, message}: {status: number; message: string}){
        this.status = status
        this.message = message
    }
}


export class EntityError extends ErrorWithStatus{
    errors: ErrorType
    constructor({
        errors, //
        message = " Validation Error"
    } : {
            errors: ErrorType
            message?: string
        }) {
        super({message, status: HTTP_STATUS.UNPROCESSABLE_ENTITY})// new ErrorWithStatus
        this.errors = errors
    }
}