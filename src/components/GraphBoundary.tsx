import { Component, type ReactNode } from 'react';
export default class GraphBoundary extends Component<{ children: ReactNode; fallback2D: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div className="loading-state" role="alert"><span>이 환경에서 그래프 렌더러를 시작하지 못했습니다.</span><button className="primary-button" onClick={this.props.fallback2D}>2D로 보기</button></div>;
    return this.props.children;
  }
}
