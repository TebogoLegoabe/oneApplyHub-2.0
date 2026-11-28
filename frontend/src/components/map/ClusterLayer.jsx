import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import { useMap } from 'react-leaflet';
import { formatCurrency } from '../../utils/format';
import { hasCoords } from '../../utils/geo';
import { clusterIcon, propertyIcon } from './icons';

/**
 * Residence price pins, clustered when they overlap (Braamfontein is dense).
 * Leaflet.markercluster is imperative, so markers are managed directly on the map.
 * The active residence (hovered or selected) lights up its pin, or its cluster if hidden in one.
 */
const ClusterLayer = ({ properties, activeId, onSelect, onHover, interactive = true }) => {
  const map = useMap();
  const groupRef = useRef(null);
  const markersRef = useRef(new Map());
  const highlightRef = useRef(null);
  const handlersRef = useRef({ onSelect, onHover });
  handlersRef.current = { onSelect, onHover };

  useEffect(() => {
    // Several residences share a street-level pin, so clusters are kept to max zoom and
    // then "spiderfied" — otherwise identical pins would stack and become unclickable.
    const group = L.markerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      maxClusterRadius: 42,
      iconCreateFunction: clusterIcon,
      chunkedLoading: true,
    });
    groupRef.current = group;
    map.addLayer(group);
    const markers = markersRef.current;
    return () => {
      map.removeLayer(group);
      groupRef.current = null;
      markers.clear();
    };
  }, [map]);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    group.clearLayers();
    markersRef.current.clear();
    const markers = properties.filter(hasCoords).map((property) => {
      const marker = L.marker([Number(property.latitude), Number(property.longitude)], {
        icon: propertyIcon(property, property.id === activeId),
        title: `${property.name}, from ${formatCurrency(property.price_min)} per month`,
        riseOnHover: true,
        // Preview maps are decorative: keep their pins out of the tab order.
        keyboard: interactive,
        interactive,
      });
      marker.on('click', () => handlersRef.current.onSelect?.(property.id));
      marker.on('mouseover', () => handlersRef.current.onHover?.(property.id));
      marker.on('mouseout', () => handlersRef.current.onHover?.(null));
      markersRef.current.set(property.id, { marker, property });
      return marker;
    });
    group.addLayers(markers);
    // activeId is applied by the effect below; rebuilding markers on hover would be wasteful.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [properties, interactive]);

  // A residence hidden inside a cluster can't light up its own pin, so light up the cluster.
  // Clusters are rebuilt on every zoom, so this is re-applied after each one.
  const activeRef = useRef(activeId);
  activeRef.current = activeId;
  const highlightCluster = useRef(() => {});
  highlightCluster.current = () => {
    const previous = highlightRef.current;
    if (previous) {
      previous.getElement?.()?.classList.remove('is-active');
      previous.setZIndexOffset(0);
    }
    highlightRef.current = null;
    const entry = activeRef.current == null ? null : markersRef.current.get(activeRef.current);
    const parent = entry && groupRef.current?.getVisibleParent(entry.marker);
    if (parent && parent !== entry.marker) {
      parent.getElement?.()?.classList.add('is-active');
      // Above campus markers (offset 400–900), like an active pin.
      parent.setZIndexOffset(1000);
      highlightRef.current = parent;
    }
  };

  useEffect(() => {
    markersRef.current.forEach(({ marker, property }, id) => {
      const active = id === activeId;
      marker.setIcon(propertyIcon(property, active));
      marker.setZIndexOffset(active ? 1000 : 0);
    });
    highlightCluster.current();
  }, [activeId, properties]);

  useEffect(() => {
    const group = groupRef.current;
    const reapply = () => highlightCluster.current();
    map.on('zoomend moveend', reapply);
    group?.on('animationend', reapply);
    return () => {
      map.off('zoomend moveend', reapply);
      group?.off('animationend', reapply);
    };
  }, [map]);

  return null;
};

export default ClusterLayer;
