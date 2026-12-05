import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Marker } from 'react-native-maps';

/**
 * Custom-view marker. Google Maps on iOS snapshots the child view; with
 * tracksViewChanges={false} from the start the snapshot can be taken before
 * the view is laid out, leaving an invisible pin. Track briefly, then stop
 * (keeps scrolling smooth). Moving / rotating the marker afterwards is done
 * natively through the coordinate / rotation props and needs no tracking.
 */
const ViewMarker = ({ children, ...props }) => {
    const [tracking, setTracking] = useState(true);
    useEffect(() => {
        const t = setTimeout(() => setTracking(false), 800);
        return () => clearTimeout(t);
    }, []);
    return (
        <Marker tracksViewChanges={tracking} {...props}>
            <View collapsable={false}>{children}</View>
        </Marker>
    );
};

export default ViewMarker;
