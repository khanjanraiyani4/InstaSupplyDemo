#import <React/RCTBridgeModule.h>

// Exposes the Swift BackgroundLocation module (DriverLocationTracker.swift) to JS.
@interface RCT_EXTERN_MODULE(BackgroundLocation, NSObject)

RCT_EXTERN_METHOD(start:(NSDictionary *)options
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(stop:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

@end
