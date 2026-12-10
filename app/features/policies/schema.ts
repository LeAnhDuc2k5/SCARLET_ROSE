import type { Product } from '../catalog/types';
import type { CMS } from '../cms/types';
import { POLICY_PROFILES, SHIPPING_PATH, RETURNS_PATH, shippingRates, validShipping, validReturns, type ProfileKey } from './policies';
const S = 'https://schema.org/';
const money = (value: number) => ({ '@type': 'MonetaryAmount', value, currency: 'VND' });
const duration = (minValue: number, maxValue: number) => ({ '@type': 'QuantitativeValue', minValue, maxValue, unitCode: 'DAY' });
const regions = (countries: string[]) => countries.map(addressCountry => ({ '@type': 'DefinedRegion', addressCountry }));
export function shippingService(cms: CMS, origin: string, key: ProfileKey) {
  const p = cms.settings.commerce_policies?.[key]?.shipping, rates = shippingRates(cms.settings);
  if (!validShipping(p) || !rates) return;
  const condition = (value: number, minValue: number, maxValue?: number) => ({ '@type': 'ShippingConditions',
    shippingDestination: regions(p.countries), shippingRate: money(value),
    orderValue: { '@type': 'MonetaryAmount', currency: 'VND', minValue, ...(maxValue == null ? {} : { maxValue }) },
    transitTime: { '@type': 'ServicePeriod', duration: duration(p.transit_min, p.transit_max), businessDays: p.transit_days!.map(day => S + day) } });
  return { '@type': 'ShippingService', '@id': origin + SHIPPING_PATH + '#' + key,
    name: 'Giao hàng · ' + POLICY_PROFILES[key], description: p.description,
    fulfillmentType: S + 'FulfillmentTypeDelivery',
    handlingTime: { '@type': 'ServicePeriod', duration: duration(p.handling_min, p.handling_max), businessDays: p.handling_days!.map(day => S + day) },
    shippingConditions: rates.threshold > 0 ? [condition(rates.fee, 0, rates.threshold - 1), condition(0, rates.threshold)] : [condition(rates.fee, 0)] };
}
export function returnPolicy(cms: CMS, origin: string, key: ProfileKey) {
  const p = cms.settings.commerce_policies?.[key]?.returns;
  if (!validReturns(p)) return;
  return { '@type': 'MerchantReturnPolicy', '@id': origin + RETURNS_PATH + '#' + key,
    applicableCountry: p.countries, returnPolicyCategory: S + ({ finite: 'MerchantReturnFiniteReturnWindow', unlimited: 'MerchantReturnUnlimitedWindow', not_permitted: 'MerchantReturnNotPermitted' }[p.category!]),
    merchantReturnLink: origin + RETURNS_PATH + '#' + key,
    ...(p.category === 'not_permitted' ? {} : {
      ...(p.category === 'finite' ? { merchantReturnDays: p.days } : {}),
      returnMethod: S + (p.method === 'mail' ? 'ReturnByMail' : 'ReturnInStore'),
      returnFees: S + ({ free: 'FreeReturn', fixed: 'ReturnShippingFees', customer: 'ReturnFeesCustomerResponsibility' }[p.fees!]),
      ...(p.fees === 'fixed' ? { returnShippingFeesAmount: money(p.fee!) } : {}),
    }) };
}
export function offerPolicies(product: Product, cms: CMS, origin: string) {
  const key = product.made_to_order ? 'made_to_order' : 'standard';
  const p = cms.settings.commerce_policies?.[key]?.shipping, rates = shippingRates(cms.settings), returns = returnPolicy(cms, origin, key);
  return {
    ...(validShipping(p) && rates ? { shippingDetails: p.countries.map(addressCountry => ({
      '@type': 'OfferShippingDetails', shippingDestination: { '@type': 'DefinedRegion', addressCountry },
      shippingRate: money(rates.threshold > 0 && product.price >= rates.threshold ? 0 : rates.fee),
      ...(p.handling_days!.length === p.transit_days!.length && p.handling_days!.every(day => p.transit_days!.includes(day)) ? { deliveryTime: { '@type': 'ShippingDeliveryTime', businessDays: { '@type': 'OpeningHoursSpecification', dayOfWeek: p.transit_days!.map(day => S + day) }, handlingTime: duration(p.handling_min, p.handling_max), transitTime: duration(p.transit_min, p.transit_max) } } : {}),
    })) } : {}),
    ...(returns ? { hasMerchantReturnPolicy: returns } : {}),
  };
}
/** Only publish shop-wide defaults when all product classes have an explicit override. */
export function organizationPolicies(products: Product[], cms: CMS, origin: string) {
  const keys: ProfileKey[] = products.length ? [...new Set(products.map(p => p.made_to_order ? 'made_to_order' as const : 'standard' as const))] : ['standard'];
  const shipping = keys.map(key => shippingService(cms, origin, key));
  const returns = keys.map(key => returnPolicy(cms, origin, key));
  return { ...(shipping.every(Boolean) ? { hasShippingService: shipping.length === 1 ? shipping[0] : shipping } : {}), ...(returns.every(Boolean) ? { hasMerchantReturnPolicy: returns[0] } : {}) };
}
