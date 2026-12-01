import 'dotenv/config';
import axios from 'axios';

import monnifyConfig from '../config/monnify.js';

import {
  getMonnifyToken,
} from '../services/monnifyService.js';

const testMonnify = async () => {
  try {
    console.log('Connecting to Monnify...');

    console.log(
      'Environment:',
      monnifyConfig.baseURL
    );

    const accessToken = await getMonnifyToken();

    if (!accessToken) {
      throw new Error('Access token not received');
    }

    console.log(
      'Monnify authentication successful'
    );

    console.log(
      'Access token received: YES'
    );

    console.log(
      'Monnify connection is working'
    );
  } catch (error) {
    console.error('Monnify connection failed');

    if (axios.isAxiosError(error)) {
      console.error(
        'Status:',
        error.response?.status
      );

      console.error(
        'Message:',
        error.response?.data?.responseMessage ||
          error.message
      );
    } else {
      console.error('Message:', error.message);
    }

    process.exitCode = 1;
  }
};

testMonnify();