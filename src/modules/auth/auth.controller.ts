import type { RequestHandler } from "express";
import { authService } from './auth.service';



const register: RequestHandler = async (req, res, next) => {
    try {

        const result = await authService.register(req.body);
       
        res.send ({
        message: "User Registered Succesfully",
        data : result,

    });
    } catch (error : unknown) {

        res.send({

            message : error instanceof Error ? error.message : String(error),
            data: error,
        });
    }
};
const login : RequestHandler = async(req,res,next)=>{

    try {
        const {email, pasword}=req.body;
        const {user,token} = await authService.login(email,pasword)
        
         res.send ({
        message: "User Registered Succesfully",
        data : {
            user,
            token,
        }

    });


    } catch (error : unknown) {
        
        res.send({

            message : error instanceof Error ? error.message : String(error),
            data: error,
        });
    }
}
export const authController = {
    register, login
}