import React from 'react';
import Box from '@mui/material/Box';
import Sphinx_Diagram from '../diagrams/sphinx_diagram.svg';
import Proxima_Diagram from '../diagrams/proxima_diagram.svg';
import Prometheus_Diagram from '../diagrams/prometheus_diagram.svg';
import { GaugeReading } from './GaugeReading';
import { Valve } from './Valve';
import proxima_configs from '../configs/proxima_configs.json';
import sphinx_configs from '../configs/sphinx_configs.json';
import prometheus_configs from '../configs/prometheus_configs.json';
import { isPtDisconnected, latestRawReadings } from '../logic/sensorStatus';
import "../styles/proxima_diagram.css";
import "../styles/sphinx_diagram.css";
import "../styles/prometheus_diagram.css";

// The diagram and every overlay are laid out on this fixed canvas, in pixels.
const DIAGRAM_WIDTH = 1000;
const DIAGRAM_HEIGHT = 550;

class DiagramControls extends React.Component {
    constructor(props){
        super(props);
        this.state = { scale: 1 };
        this.outerRef = React.createRef();
        this.props = props;
        this.interface = props.interface.current;
        this.css_config = "";
        this.config = this.getActiveConfig();
        this.gauge_keys = this.getGaugeKeys(this.config);
        this.driver_keys = this.getDriverKeys(this.config);

        this.gauge_refs = this.gauge_keys.reduce((acc, key) => {
            acc[key] = React.createRef();
            return acc;
        }, {});

        this.valve_refs = this.driver_keys.reduce((acc, key) => {
            acc[key] = React.createRef();
            return acc;
        }, {});
    }

    componentDidMount() {
        if (typeof ResizeObserver !== "undefined") {
            this.resizeObserver = new ResizeObserver(this.fitToSpace);
            this.resizeObserver.observe(this.outerRef.current);
        }
        window.addEventListener("resize", this.fitToSpace);
        this.fitToSpace();
    }

    componentWillUnmount() {
        this.resizeObserver?.disconnect();
        window.removeEventListener("resize", this.fitToSpace);
    }

    // Scale the whole canvas (image and overlays together) to fill the column's width,
    // without running past the bottom of the window.
    fitToSpace = () => {
        const outer = this.outerRef.current;
        if (!outer) {
            return;
        }
        const top = outer.getBoundingClientRect().top + window.scrollY;
        const byWidth = outer.clientWidth / DIAGRAM_WIDTH;
        const byHeight = (window.innerHeight - top - 16) / DIAGRAM_HEIGHT;
        const scale = Math.max(0.5, Math.min(byWidth, byHeight));
        if (Math.abs(scale - this.state.scale) > 0.01) {
            this.setState({ scale });
        }
    }

    getActiveConfig = () => {
        const path = window.location.pathname.toLowerCase();
        if (path.includes("proximamaindisplay")) {
            this.css_config = "proxima";
            return proxima_configs;
        }
        if (path.includes("prometheusmaindisplay")) {
            this.css_config = "prometheus";
            return prometheus_configs;
        }
        this.css_config = "sphinx";
        return sphinx_configs;
    }

    getGaugeKeys = (config) => {
        const pts = Object.values(config?.sensor_ids?.pts || {});
        const lcs = Object.values(config?.sensor_ids?.lcs || {});
        return [...new Set([...pts, ...lcs])];
    }

    getDriverKeys = (config) => {
        return Object.values(config?.sensor_ids?.drivers || {}).filter((driver) => driver !== "ignition");
    }

    update(dataManager) {
        const data = dataManager.modifiedDataset;
        this.interface = this.props.interface.current;
        if (data === null || data.length === 0) {
            return;
        }

        const rawData = latestRawReadings(dataManager);
        for (const [sensor, val] of Object.entries(data[data.length - 1])) {
            if (sensor in this.gauge_refs && this.gauge_refs[sensor].current !== null) {
                const disconnected = isPtDisconnected(this.config, sensor, rawData[sensor]);
                this.gauge_refs[sensor].current.setValue(val, disconnected);
            }
        }

        const valves = dataManager.valve_states;
        for (const driver of this.driver_keys) {
            if (this.valve_refs[driver]?.current) {
                this.valve_refs[driver].current.setOpen(Boolean(valves[driver]));
            }
        }
    }

    sendDriverCommand(driver_name) {
        return (state) => {
            this.interface?.sendDriverUpdate(driver_name, state);
        };
    }

    renderGauge = (sensor) => {
        return (
            <div class={this.css_config}>
            <div key={sensor} id={sensor}>
                <GaugeReading
                    title={sensor}
                    size={sensor === "thrust_lc" ? 90 : 70}
                    ref={this.gauge_refs[sensor]}
                />
            </div>
            </div>
        );
    }

    renderValve = (driver) => {
        return (
            <div class={this.css_config}>
            <div key={driver} id={driver}>
                <Valve
                    title={driver}
                    authenticated={this.props.authenticated}
                    toggle_cmd={this.sendDriverCommand(driver)}
                    // valves listed in "inverted_drivers" are open with no voltage, closed when powered
                    opposite={(this.config?.inverted_drivers || []).includes(driver)}
                    // valves listed in "label_below_drivers" show their name and state under the valve
                    text_bottom={(this.config?.label_below_drivers || []).includes(driver)}
                    ref={this.valve_refs[driver]}
                />
            </div>
            </div>
        );
    }

    render() {
        const path = window.location.pathname.toLowerCase();
        let diagram = Sphinx_Diagram;
        if (path.includes("proximamaindisplay")) {
            diagram = Proxima_Diagram;
        } else if (path.includes("prometheusmaindisplay")) {
            diagram = Prometheus_Diagram;
        }

        const { scale } = this.state;
        return (
            <div ref={this.outerRef} style={{width: "100%", height: DIAGRAM_HEIGHT * scale}}>
            <div style={{position: "relative", width: DIAGRAM_WIDTH, height: DIAGRAM_HEIGHT,
                         transform: `scale(${scale})`, transformOrigin: "top left"}}>
                <img src={diagram} alt="Diagram" style={{height: DIAGRAM_HEIGHT, width: DIAGRAM_WIDTH}}></img>
                <Box sx={{textAlign: "center"}} id="diagram-box">
                    {this.gauge_keys.map(this.renderGauge)}
                    {this.driver_keys.map(this.renderValve)}
                </Box>
            </div>
            </div>
        );
    }
}

export { DiagramControls };
