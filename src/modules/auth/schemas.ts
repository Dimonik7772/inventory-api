import Joi from 'joi';

export interface Credentials {
  email: string;
  password: string;
}

/** The request body of register and login. */
export const credentialsSchema = Joi.object<Credentials, true>({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().min(8).max(128).required(),
})
  .required()
  .label('body');
