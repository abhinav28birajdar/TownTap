import {initPaymentSheet, initStripe, presentPaymentSheet, PaymentSheetError} from '@stripe/stripe-react-native';

export async function payForVisit(publishableKey:string, secret:string){
  await initStripe({publishableKey,urlScheme:'towntap'});
  const init=await initPaymentSheet({
    merchantDisplayName:'TownTap', paymentIntentClientSecret:secret,
    allowsDelayedPaymentMethods:false, returnURL:'towntap://stripe-redirect',
  });
  if(init.error)throw new Error('Unable to prepare secure checkout. Retry or switch back to cash.');
  const {error}=await presentPaymentSheet();
  if(error?.code===PaymentSheetError.Canceled)return false;
  if(error)throw new Error('Payment could not be completed. Check payment status before retrying.');
  return true;
}
