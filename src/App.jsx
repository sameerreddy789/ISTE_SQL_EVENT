import FallingText from './FallingText';
import NeuralBackground from '@/components/ui/flow-field-background';
import './App.css';

function App() {

    return (
        <div className="app">
            {/* Neural Background */}
            <div className="background-animation">
                <NeuralBackground
                    color="#818cf8" // Indigo-400
                    trailOpacity={0.1}
                    speed={0.8}
                    particleCount={600}
                />
            </div>

            {/* Main Content */}
            <div className="content-wrapper">
                {/* Hero Section with FallingText */}
                <section className="hero-section">
                    <div className="hero-content">
                        <div className="title-container">
                            <FallingText
                                text="ISTE SQL EVENT"
                                highlightWords={["ISTE", "SQL", "EVENT"]}
                                highlightClass="highlighted"
                                trigger="hover"
                                backgroundColor="transparent"
                                wireframes={false}
                                gravity={0.05}
                                frictionAir={0.1}
                                fontSize="5rem"
                                mouseConstraintStiffness={0.9}
                            />

                            {/* Hidden Door Button - Positioned Behind Text */}
                            <div className="door-container">
                                <button
                                    className="mystery-door-btn"
                                    onClick={() => window.location.href = '/game'}
                                    title="Enter the SQL Escape Room"
                                >
                                    <span className="door-icon">🚪</span>
                                    <span className="door-text">ENTER ARENA</span>
                                </button>
                            </div>
                        </div>

                        <p className="subtitle">
                            Where Data Meets Innovation
                        </p>

                        <div className="hover-hint-box">
                            <p className="hint-text">
                                💡 Hover the <span className="highlight-text">ISTE SQL EVENT</span> text to activate the physics!
                            </p>
                        </div>
                    </div>
                </section>

                {/* Footer */}
                <footer className="footer">
                    <p>Indian Society for Technical Education</p>
                    <div className="footer-links">
                        <a href="#about">About</a>
                        <a href="#contact">Contact</a>
                        <a href="#sponsors">Sponsors</a>
                    </div>
                </footer>
            </div>
        </div>
    );
}

export default App;
